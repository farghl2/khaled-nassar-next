import type { Prisma } from "@/server/platform/database/generated/client";
import type { PrismaClient } from "@/server/platform/database/prisma-client";
import { activePrismaClient } from "@/server/platform/database/prisma-transaction-runner";
import type { SettingChange, SettingChangeRepository, SettingsRepository, StoredSettings } from "../domain/repositories";
import type { SettingsValue } from "../domain/settings-group";

type SettingRow = { key: string; value: Prisma.JsonValue; version: number; updatedAt: Date; updatedById: string | null };

function toStored(row: SettingRow): StoredSettings {
  return { key: row.key, value: (row.value ?? {}) as SettingsValue, version: row.version, updatedAt: row.updatedAt, updatedBy: row.updatedById };
}

const json = (value: SettingsValue) => value as Prisma.InputJsonValue;

/** site_setting rows (spec 08 §6). The version check is part of the write, so two saves can't both win. */
export class PrismaSettingsRepository implements SettingsRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private get db() {
    return activePrismaClient(this.prisma);
  }

  async find(key: string): Promise<StoredSettings | null> {
    const row = await this.db.siteSetting.findUnique({ where: { key } });
    return row ? toStored(row) : null;
  }

  async findMany(keys: readonly string[]): Promise<StoredSettings[]> {
    const rows = await this.db.siteSetting.findMany({ where: { key: { in: [...keys] } } });
    return rows.map(toStored);
  }

  async save(input: { key: string; value: SettingsValue; expectedVersion: number; updatedBy: string; now: Date }): Promise<boolean> {
    if (input.expectedVersion === 0) {
      // First save: the row must not exist yet. ON CONFLICT DO NOTHING keeps a race from failing the transaction.
      const inserted = await this.db.$executeRaw`
        INSERT INTO site_setting (key, value, version, updated_by, created_at, updated_at)
        VALUES (${input.key}, ${JSON.stringify(input.value)}::jsonb, 1, ${input.updatedBy}::uuid, ${input.now}, ${input.now})
        ON CONFLICT (key) DO NOTHING`;
      return inserted === 1;
    }
    const updated = await this.db.siteSetting.updateMany({
      where: { key: input.key, version: input.expectedVersion },
      data: { value: json(input.value), version: input.expectedVersion + 1, updatedById: input.updatedBy, updatedAt: input.now },
    });
    return updated.count === 1;
  }
}

type ChangeRow = {
  id: string;
  settingKey: string;
  changedPaths: string[];
  before: Prisma.JsonValue;
  after: Prisma.JsonValue;
  version: number;
  restoredFromId: string | null;
  changedById: string;
  createdAt: Date;
};

function toChange(row: ChangeRow): SettingChange {
  return {
    id: row.id,
    settingKey: row.settingKey,
    changedPaths: row.changedPaths,
    before: row.before as SettingsValue,
    after: row.after as SettingsValue,
    version: row.version,
    restoredFromId: row.restoredFromId,
    changedBy: row.changedById,
    createdAt: row.createdAt,
  };
}

/** setting_change rows: appended in the same transaction as the save, never edited (spec 08 §3.2). */
export class PrismaSettingChangeRepository implements SettingChangeRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private get db() {
    return activePrismaClient(this.prisma);
  }

  async append(change: SettingChange): Promise<void> {
    await this.db.settingChange.create({
      data: {
        id: change.id,
        settingKey: change.settingKey,
        changedPaths: change.changedPaths,
        before: json(change.before),
        after: json(change.after),
        version: change.version,
        restoredFromId: change.restoredFromId,
        changedById: change.changedBy,
        createdAt: change.createdAt,
      },
    });
  }

  async find(id: string): Promise<SettingChange | null> {
    const row = await this.db.settingChange.findUnique({ where: { id } });
    return row ? toChange(row) : null;
  }

  async list(input: { keys: readonly string[]; page: number; pageSize: number }): Promise<{ items: SettingChange[]; total: number }> {
    const where = { settingKey: { in: [...input.keys] } };
    const [rows, total] = await Promise.all([
      this.db.settingChange.findMany({ where, orderBy: [{ createdAt: "desc" }, { id: "desc" }], skip: (input.page - 1) * input.pageSize, take: input.pageSize }),
      this.db.settingChange.count({ where }),
    ]);
    return { items: rows.map(toChange), total };
  }
}
