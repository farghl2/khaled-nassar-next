import { NO_ARTICLES, type ArticleCounts, type ArticleTaxonomyUsage } from "../application/ports/article-taxonomy-usage.port";

/**
 * Used until the articles module (spec 03) ships its adapter: no article uses any section or tag yet,
 * so every count is zero and there are no links to move.
 */
export class NullArticleTaxonomyUsage implements ArticleTaxonomyUsage {
  async sectionUsage(): Promise<ArticleCounts> {
    return NO_ARTICLES;
  }
  async sectionUsageAll(): Promise<Map<string, ArticleCounts>> {
    return new Map();
  }
  async tagUsage(): Promise<Map<string, ArticleCounts>> {
    return new Map();
  }
  async lastPublishedAt(): Promise<Map<string, Date>> {
    return new Map();
  }
  async moveTagLinks(): Promise<{ articleIds: string[] }> {
    return { articleIds: [] };
  }
  async removeTagLinks(): Promise<{ articleIds: string[] }> {
    return { articleIds: [] };
  }
  async moveSectionArticles(): Promise<{ articleIds: string[] }> {
    return { articleIds: [] };
  }
}
