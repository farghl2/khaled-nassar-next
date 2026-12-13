import type { Language } from "../../domain/home-pin";

/**
 * What the live module needs from other modules (spec 06 §4.3). Modules never import each other's layers:
 * the composition root builds these from their index.ts.
 */

/** A published article in one language, as the lead story shows it. */
export type LeadStoryArticleCard = { articleId: string; slug: string; title: string; publishedAt: Date };

/** The articles module's `ArticlesForBrief` (spec 06 §2 "Changes in built modules", articles item 3). */
export interface PublishedArticles {
  /** Cards of the ids published in the language, in the order given; the rest are left out. */
  cardsByIds(input: { ids: readonly string[]; language: Language }): Promise<LeadStoryArticleCard[]>;
  /** Published articles in the language whose headline contains `q` (all when empty), newest first. */
  search(input: { language: Language; q: string; limit: number }): Promise<LeadStoryArticleCard[]>;
}
