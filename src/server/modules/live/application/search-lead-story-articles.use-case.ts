import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { Language } from "../domain/home-pin";
import { articleView, type LeadStoryArticleView } from "./lead-story-views";
import { MANAGE_LEAD_STORY } from "./permissions";
import type { PublishedArticles } from "./ports/live-ports";

const MAX_RESULTS = 20;

export type SearchLeadStoryArticlesInput = { language: Language; q: string; articleId?: string };

/**
 * The article search on the lead-story page (spec 06 §8.2): published articles in that language, newest
 * first. With `articleId` (the editor's "Pin as lead story"), only that article, if it is published there.
 * Through the articles module, so someone with `siteNav` but not `viewContent` can still pin.
 */
export class SearchLeadStoryArticles {
  constructor(private readonly articles: PublishedArticles) {}

  async execute(actor: Actor, input: SearchLeadStoryArticlesInput): Promise<LeadStoryArticleView[]> {
    requirePermission(actor, MANAGE_LEAD_STORY);
    const cards = input.articleId
      ? await this.articles.cardsByIds({ ids: [input.articleId], language: input.language })
      : await this.articles.search({ language: input.language, q: input.q, limit: MAX_RESULTS });
    return cards.map(articleView);
  }
}
