import type { Prisma } from "@/server/platform/database/generated/client";
import type { PrismaClient } from "@/server/platform/database/prisma-client";
import { activePrismaClient } from "@/server/platform/database/prisma-transaction-runner";
import type { SiteStatusStore } from "../domain/repositories";

/** site_status rows (spec 08 §6): machine-written state, never in the history. */
export class PrismaSiteStatusStore implements SiteStatusStore {
  constructor(private readonly prisma: PrismaClient) {}

  private get db() {
    return activePrismaClient(this.prisma);
  }

  async get(key: string): Promise<unknown> {
    return (await this.db.siteStatus.findUnique({ where: { key } }))?.value ?? null;
  }

  async put(key: string, value: unknown): Promise<void> {
    const json = value as Prisma.InputJsonValue;
    await this.db.siteStatus.upsert({ where: { key }, create: { key, value: json }, update: { value: json } });
  }

  async putIfMissing(key: string, value: unknown): Promise<unknown> {
    await this.db.siteStatus.createMany({ data: [{ key, value: value as Prisma.InputJsonValue }], skipDuplicates: true });
    return this.get(key);
  }
}
