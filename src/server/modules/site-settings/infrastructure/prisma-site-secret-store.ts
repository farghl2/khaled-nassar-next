import type { Prisma } from "@/server/platform/database/generated/client";
import type { PrismaClient } from "@/server/platform/database/prisma-client";
import { activePrismaClient } from "@/server/platform/database/prisma-transaction-runner";
import type { GoogleKeyInfo, SiteSecretStore, StoredSecret } from "../domain/repositories";

/** site_secret rows (spec 08 §2.14): the sealed value and its public facts. Never logged, never returned. */
export class PrismaSiteSecretStore implements SiteSecretStore {
  constructor(private readonly prisma: PrismaClient) {}

  private get db() {
    return activePrismaClient(this.prisma);
  }

  async get(key: string): Promise<StoredSecret | null> {
    const row = await this.db.siteSecret.findUnique({ where: { key } });
    if (!row) return null;
    return { ciphertext: new Uint8Array(row.ciphertext), publicInfo: row.publicInfo as GoogleKeyInfo, updatedBy: row.updatedById, updatedAt: row.updatedAt };
  }

  async put(key: string, secret: { ciphertext: Uint8Array; publicInfo: GoogleKeyInfo; updatedBy: string }): Promise<void> {
    const data = { ciphertext: Buffer.from(secret.ciphertext), publicInfo: secret.publicInfo as Prisma.InputJsonValue, updatedById: secret.updatedBy };
    await this.db.siteSecret.upsert({ where: { key }, create: { key, ...data }, update: data });
  }

  async delete(key: string): Promise<void> {
    await this.db.siteSecret.deleteMany({ where: { key } });
  }
}
