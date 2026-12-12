import type { Actor } from "@/server/platform/permissions/actor";
import type { SettingsRepository } from "../domain/repositories";
import type { SettingsValue } from "../domain/settings-group";
import { normaliseValue } from "../domain/settings-value";
import type { StaffNames } from "./ports/site-settings-ports";
import { editableGroup, editableGroups } from "./settings-access";
import type { SettingsReader } from "./settings-reader";
import type { SettingsGroupSummary, SettingsGroupView } from "./settings-views";
import type { SettingsWriter } from "./settings-writer";

/** The settings hub: groups the actor may edit, each with a one-line summary (spec 08 §4). */
export class ListSettingsGroups {
  constructor(
    private readonly settings: SettingsRepository,
    private readonly staff: StaffNames,
  ) {}

  async execute(actor: Actor): Promise<SettingsGroupSummary[]> {
    const groups = editableGroups(actor);
    if (groups.length === 0) return [];
    const stored = new Map((await this.settings.findMany(groups.map((group) => group.key))).map((row) => [row.key, row]));
    const editors = [...stored.values()].map((row) => row.updatedBy).filter((id): id is string => id !== null);
    const names = editors.length > 0 ? await this.staff.names(editors) : new Map<string, string>();
    return groups.map((group) => {
      const row = stored.get(group.key);
      return {
        key: group.key,
        summary: group.summary(normaliseValue(group, row?.value)),
        updatedAt: row?.updatedAt?.toISOString() ?? null,
        updatedBy: row?.updatedBy ? { id: row.updatedBy, name: names.get(row.updatedBy) ?? "" } : null,
      };
    });
  }
}

export class GetSettingsGroup {
  constructor(private readonly reader: SettingsReader) {}

  async execute(actor: Actor, key: string): Promise<SettingsGroupView> {
    const group = editableGroup(actor, key);
    return this.reader.view(group, await this.reader.current(group));
  }
}

export type SaveSettingsInput = { key: string; value: SettingsValue; version: number; confirmation?: string };

/** Saves a whole group (spec 08 §4). A save with no change writes nothing and refreshes nothing. */
export class SaveSettingsGroup {
  constructor(
    private readonly reader: SettingsReader,
    private readonly writer: SettingsWriter,
  ) {}

  async execute(actor: Actor, input: SaveSettingsInput): Promise<SettingsGroupView> {
    const group = editableGroup(actor, input.key);
    const result = await this.writer.write(actor, {
      group,
      value: input.value,
      version: input.version,
      ...(input.confirmation !== undefined ? { confirmation: input.confirmation } : {}),
    });
    return this.reader.view(group, result.current, result.warnings);
  }
}
