/**
 * What this module needs to know about, and do to, the articles that use sections and tags
 * (spec 04 §2.3, §2.12). The articles module owns `article.section_id` and `article_tag`, implements
 * this port and exports the adapter from its index.ts; the composition root wires it in.
 * Write methods run inside the caller's transaction (TransactionRunner) and never revalidate pages.
 */
export type ArticleCounts = { total: number; published: { ar: number; en: number } };

export interface ArticleTaxonomyUsage {
  sectionUsage(sectionId: string): Promise<ArticleCounts>;
  /** Counts for every section that has at least one article. */
  sectionUsageAll(): Promise<Map<string, ArticleCounts>>;
  tagUsage(tagIds: readonly string[]): Promise<Map<string, ArticleCounts>>;
  /** Latest publish date per section or tag id in a language, for the sitemap. */
  lastPublishedAt(kind: "section" | "tag", language: "ar" | "en"): Promise<Map<string, Date>>;
  /** An article that has both tags keeps one link. */
  moveTagLinks(input: { fromTagId: string; toTagId: string }): Promise<{ articleIds: string[] }>;
  removeTagLinks(input: { tagId: string }): Promise<{ articleIds: string[] }>;
  moveSectionArticles(input: { fromSectionId: string; toSectionId: string }): Promise<{ articleIds: string[] }>;
}

export const NO_ARTICLES: ArticleCounts = { total: 0, published: { ar: 0, en: 0 } };
