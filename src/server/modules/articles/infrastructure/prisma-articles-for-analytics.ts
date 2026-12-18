import type { PrismaClient } from "@/server/platform/database/prisma-client";
import type { Language } from "../domain/working-copy";

/** Article facts the analytics module reads (spec 11 "Needs from other specs"): read-only. */
export class ArticlesForAnalytics {
  constructor(private readonly prisma: PrismaClient) {}

  /** Is the article published in this language? The view counter asks before counting (T-DATA-01). */
  async isPublished(articleId: string, language: Language): Promise<boolean> {
    const count = await this.prisma.articleTranslation.count({ where: { articleId, language, status: "published", article: { archivedAt: null } } });
    return count > 0;
  }
}
