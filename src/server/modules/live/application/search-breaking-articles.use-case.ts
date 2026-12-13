import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { Language } from "../domain/home-pin";
import { BREAKING_TYPE } from "./breaking-targets";
import { articleView, type LeadStoryArticleView } from "./lead-story-views";
import { MANAGE_BREAKING } from "./permissions";
import type { PublishedArticles } from "./ports/live-ports";

const MAX_RESULTS = 20;

/**
 * The article search of "Show banner" (spec 06 §8.2): breaking articles published in the language, newest
 * first. Through the articles module, so someone with `breaking` but not `viewContent` can still choose.
 */
export class SearchBreakingArticles {
  constructor(private readonly articles: PublishedArticles) {}

  async execute(actor: Actor, input: { language: Language; q: string }): Promise<LeadStoryArticleView[]> {
    requirePermission(actor, MANAGE_BREAKING);
    const cards = await this.articles.search({ language: input.language, q: input.q, limit: MAX_RESULTS, types: [BREAKING_TYPE] });
    return cards.map(articleView);
  }
}
