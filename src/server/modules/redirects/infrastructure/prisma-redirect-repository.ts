import type { PrismaClient } from "@/server/platform/database/prisma-client";
import { activePrismaClient } from "@/server/platform/database/prisma-transaction-runner";
import type { Redirect } from "../domain/redirect";
import type { RedirectRepository } from "../domain/redirect-repository";

/** Redirects in PostgreSQL (ERD Area 8). Joins the caller's transaction when there is one. */
export class PrismaRedirectRepository implements RedirectRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private get db() {
    return activePrismaClient(this.prisma);
  }

  async findByFromPath(fromPath: string): Promise<Redirect | null> {
    const row = await this.db.redirect.findUnique({ where: { fromPath } });
    return row
      ? { id: row.id, fromPath: row.fromPath, toPath: row.toPath, isAutomatic: row.isAutomatic, createdBy: row.createdById }
      : null;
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
