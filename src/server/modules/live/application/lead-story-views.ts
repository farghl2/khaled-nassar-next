import { CACHE_TAGS } from "@/server/platform/cache-revalidation/cache-tags";
import type { HomePin, Language } from "../domain/home-pin";
import type { LeadStoryArticleCard, PublishedArticles } from "./ports/live-ports";

/** What the lead-story use cases answer (spec 06 §5 "Lead story pin"). Times are ISO strings. */

export type LeadStoryArticleView = { articleId: string; slug: string; title: string; publishedAt: string };

export type LeadStoryPinView = {
  language: Language;
  articleId: string;
  /** null: until someone removes it. */
  pinnedUntil: string | null;
  /** True while it hasn't ended and its article is still published in that language. */
  inEffect: boolean;
  /** null when the article is no longer published in that language: the home page shows the newest article. */
  article: LeadStoryArticleView | null;
};

export const LANGUAGES: readonly Language[] = ["ar", "en"];

export function articleView(card: LeadStoryArticleCard): LeadStoryArticleView {
  return { articleId: card.articleId, slug: card.slug, title: card.title, publishedAt: card.publishedAt.toISOString() };
}

/** The pinned article's card, while it is published in the pin's language. */
export async function pinnedCard(articles: PublishedArticles, articleId: string, language: Language): Promise<LeadStoryArticleCard | null> {
  return (await articles.cardsByIds({ ids: [articleId], language }))[0] ?? null;
}

export function pinView(pin: HomePin, card: LeadStoryArticleCard | null, now: Date): LeadStoryPinView {
  return {
    language: pin.props.language,
    articleId: pin.props.articleId,
    pinnedUntil: pin.props.pinnedUntil?.toISOString() ?? null,
    inEffect: card !== null && pin.isInEffectAt(now),
    article: card ? articleView(card) : null,
  };
}

/** The tag of the home page's lead story in a language: pinning and removing refresh it (spec 06 §2.12). */
export const leadStoryTags = (language: Language): string[] => [CACHE_TAGS.homePin(language)];

/** How the audit entry describes a pin. */
export const pinDetails = (pin: HomePin | null) => (pin ? { articleId: pin.props.articleId, pinnedUntil: pin.props.pinnedUntil?.toISOString() ?? null } : null);
