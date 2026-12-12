import type { PrismaClient } from "@/server/platform/database/prisma-client";
import { activePrismaClient } from "@/server/platform/database/prisma-transaction-runner";
import type { Redirect } from "../domain/redirect";
import type { RedirectRepository, RedirectRow } from "../domain/redirect-repository";

/** Redirects in PostgreSQL (ERD Area 8). Joins the caller's transaction when there is one. */
export class PrismaRedirectRepository implements RedirectRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private get db() {
    return activePrismaClient(this.prisma);
  }

  async findByFromPath(fromPath: string): Promise<Redirect | null> {
    const row = await this.db.redirect.findUnique({ where: { fromPath } });
    return row ? toRedirect(row) : null;
  }

  async findById(id: string): Promise<RedirectRow | null> {
    const row = await this.db.redirect.findUnique({ where: { id } });
    return row ? { ...toRedirect(row), createdAt: row.createdAt } : null;
  }

  async deleteById(id: string): Promise<void> {
    await this.db.redirect.deleteMany({ where: { id } });
  }

  async list(input: { q?: string; automatic?: boolean; page: number; pageSize: number }): Promise<{ items: RedirectRow[]; total: number }> {
    const q = input.q?.trim();
    const where = {
      ...(input.automatic === undefined ? {} : { isAutomatic: input.automatic }),
      ...(q ? { OR: [{ fromPath: { contains: q, mode: "insensitive" as const } }, { toPath: { contains: q, mode: "insensitive" as const } }] } : {}),
    };
    const [rows, total] = await Promise.all([
      this.db.redirect.findMany({ where, orderBy: [{ createdAt: "desc" }, { id: "desc" }], skip: (input.page - 1) * input.pageSize, take: input.pageSize }),
      this.db.redirect.count({ where }),
    ]);
    return { items: rows.map((row) => ({ ...toRedirect(row), createdAt: row.createdAt })), total };
  }

  async repointTo(oldToPath: string, newToPath: string): Promise<void> {
    await this.db.redirect.updateMany({ where: { toPath: oldToPath }, data: { toPath: newToPath } });
  }

  async deleteFrom(fromPath: string): Promise<void> {
    await this.db.redirect.deleteMany({ where: { fromPath } });
  }

  async upsert(redirect: Redirect): Promise<void> {
    const data = { toPath: redirect.toPath, isAutomatic: redirect.isAutomatic, createdById: redirect.createdBy };
    await this.db.redirect.upsert({ where: { fromPath: redirect.fromPath }, create: { id: redirect.id, fromPath: redirect.fromPath, ...data }, update: data });
  }
}

function toRedirect(row: { id: string; fromPath: string; toPath: string; isAutomatic: boolean; createdById: string | null }): Redirect {
  return { id: row.id, fromPath: row.fromPath, toPath: row.toPath, isAutomatic: row.isAutomatic, createdBy: row.createdById };
}
