import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import { WHAT_HAPPENED_MAX, WHY_IT_MATTERS_MAX } from "../domain/brief-item";
import type { Language } from "../domain/daily-brief";
import { MANAGE_BRIEF } from "./permissions";
import type { PublishedArticles } from "./ports/brief-ports";

export type BriefArticleOptionView = {
  articleId: string;
  slug: string;
  title: string;
  publishedAt: string;
  /** What the item is filled with when this article is linked. */
  prefill: { whatHappened: string; whyItMatters: string | null };
};

const SEARCH_LIMIT = 20;

/**
 * "Link an article" on a brief item (A-BRIEF-01, spec 06 §4.1): published articles in the brief's language,
 * each with its prefill: the first "What happened" point (else the headline) and the article's "Why it matters".
 * Needs only `brief`, so the person preparing the brief can link articles without `viewContent`.
 */
export class SearchBriefArticles {
  constructor(private readonly articles: PublishedArticles) {}

  async execute(actor: Actor, input: { language: Language; q: string }): Promise<BriefArticleOptionView[]> {
    requirePermission(actor, MANAGE_BRIEF);
    const options = await this.articles.search({ language: input.language, q: input.q.trim(), limit: SEARCH_LIMIT });
    return options.map((option) => ({
      articleId: option.articleId,
      slug: option.slug,
      title: option.title,
      publishedAt: option.publishedAt.toISOString(),
      prefill: {
        whatHappened: (option.prefill.whatHappened[0] ?? option.title).slice(0, WHAT_HAPPENED_MAX),
        whyItMatters: option.prefill.whyItMatters?.slice(0, WHY_IT_MATTERS_MAX) ?? null,
      },
    }));
  }
}
