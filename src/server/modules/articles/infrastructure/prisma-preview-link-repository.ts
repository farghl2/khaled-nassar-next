import type { PrismaClient } from "@/server/platform/database/prisma-client";
import { activePrismaClient } from "@/server/platform/database/prisma-transaction-runner";
import type { PreviewLink, PreviewLinkRepository } from "../domain/article-repository";

type Row = { id: string; articleTranslationId: string; tokenHash: string; expiresAt: Date; createdBy: string; createdAt: Date };
const toLink = (row: Row): PreviewLink => ({ id: row.id, translationId: row.articleTranslationId, tokenHash: row.tokenHash, expiresAt: row.expiresAt, createdBy: row.createdBy, createdAt: row.createdAt });

export class PrismaPreviewLinkRepository implements PreviewLinkRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private get db() {
    return activePrismaClient(this.prisma);
  }

  async add(link: PreviewLink): Promise<void> {
    await this.db.previewLink.create({
      data: { id: link.id, articleTranslationId: link.translationId, tokenHash: link.tokenHash, expiresAt: link.expiresAt, createdBy: link.createdBy, createdAt: link.createdAt },
    });
  }

  async findByTokenHash(tokenHash: string): Promise<PreviewLink | null> {
    const row = await this.db.previewLink.findUnique({ where: { tokenHash } });
    return row ? toLink(row) : null;
  }

  async listActive(translationId: string, now: Date): Promise<PreviewLink[]> {
    const rows = await this.db.previewLink.findMany({ where: { articleTranslationId: translationId, expiresAt: { gt: now } }, orderBy: { createdAt: "desc" } });
    return rows.map(toLink);
  }

  async delete(id: string, translationId: string): Promise<boolean> {
    const { count } = await this.db.previewLink.deleteMany({ where: { id, articleTranslationId: translationId } });
    return count > 0;
  }

  async deleteExpiredBefore(cutoff: Date): Promise<number> {
    const { count } = await this.db.previewLink.deleteMany({ where: { expiresAt: { lt: cutoff } } });
    return count;
  }
}
