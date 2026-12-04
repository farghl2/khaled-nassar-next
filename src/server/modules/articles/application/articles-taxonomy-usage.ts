import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ArticleCounts, ArticleRepository } from "../domain/article-repository";

const NONE: ArticleCounts = { total: 0, published: { ar: 0, en: 0 } };

/**
 * The articles module's side of spec 04's ArticleTaxonomyUsage port (spec 03 §4, spec 04 §2.12).
 * Writes run inside the caller's transaction, record one audit entry per moved article, create no
 * revision (section and tags are live shared fields, spec 03 §2.4) and never revalidate: spec 04 does.
 * Modules don't import each other's layers, so this matches the port by shape; the composition root
 * passes it where the taxonomy module expects its ArticleTaxonomyUsage.
 */
export class ArticlesTaxonomyUsage {
  constructor(
    private readonly articles: ArticleRepository,
    private readonly audit: AuditLog,
    private readonly actorId: () => string | null = () => null,
  ) {}

  async sectionUsage(sectionId: string): Promise<ArticleCounts> {
    return (await this.articles.sectionUsage([sectionId])).get(sectionId) ?? NONE;
  }

  async sectionUsageAll(): Promise<Map<string, ArticleCounts>> {
    return this.articles.sectionUsage();
  }

  async tagUsage(tagIds: readonly string[]): Promise<Map<string, ArticleCounts>> {
    return this.articles.tagUsage(tagIds);
  }

  async lastPublishedAt(kind: "section" | "tag", language: "ar" | "en"): Promise<Map<string, Date>> {
    return this.articles.lastPublishedAt(kind, language);
  }

  async moveTagLinks(input: { fromTagId: string; toTagId: string }): Promise<{ articleIds: string[] }> {
    const articleIds = await this.articles.moveTagLinks(input.fromTagId, input.toTagId);
    await this.record(articleIds, { change: "tag_moved", from: input.fromTagId, to: input.toTagId });
    return { articleIds };
  }

  async removeTagLinks(input: { tagId: string }): Promise<{ articleIds: string[] }> {
    const articleIds = await this.articles.removeTagLinks(input.tagId);
    await this.record(articleIds, { change: "tag_removed", tagId: input.tagId });
    return { articleIds };
  }

  async moveSectionArticles(input: { fromSectionId: string; toSectionId: string }): Promise<{ articleIds: string[] }> {
    const articleIds = await this.articles.moveSectionArticles(input.fromSectionId, input.toSectionId);
    await this.record(articleIds, { change: "section_moved", from: input.fromSectionId, to: input.toSectionId });
    return { articleIds };
  }

  private async record(articleIds: readonly string[], details: Record<string, unknown>): Promise<void> {
    for (const articleId of articleIds) {
      await this.audit.record({ actorId: this.actorId(), action: "article_taxonomy_changed", entityType: "article", entityId: articleId, details });
    }
  }
}
