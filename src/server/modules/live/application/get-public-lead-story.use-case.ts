import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { Language } from "../domain/home-pin";
import type { HomePinRepository } from "../domain/home-pin-repository";
import { articleView, type LeadStoryArticleView, pinnedCard } from "./lead-story-views";
import type { PublishedArticles } from "./ports/live-ports";

export type PublicLeadStory = {
  /** null only when nothing is published in the language yet. */
  article: LeadStoryArticleView | null;
  isPinned: boolean;
  /** When the pin ends: the cached home page must change then (ADR 016). null when nothing is due to change. */
  nextChangeAt: string | null;
};

/**
 * The home page's lead story (R-HOME-04, spec 06 §2.12): the pin while it is in effect and its article is
 * still published in that language; otherwise the newest published article. Decided at read time, so a
 * pin that ended or whose article was unpublished falls back with no job run (ADR 016).
 */
export class GetPublicLeadStory {
  constructor(
    private readonly pins: HomePinRepository,
    private readonly articles: PublishedArticles,
    private readonly clock: ClockPort,
  ) {}

  async execute(input: { language: Language }): Promise<PublicLeadStory> {
    const now = this.clock.now();
    const pin = await this.pins.current(input.language);
    if (pin?.isInEffectAt(now)) {
      const card = await pinnedCard(this.articles, pin.props.articleId, input.language);
      if (card) return { article: articleView(card), isPinned: true, nextChangeAt: pin.props.pinnedUntil?.toISOString() ?? null };
    }
    const [newest] = await this.articles.search({ language: input.language, q: "", limit: 1 });
    return { article: newest ? articleView(newest) : null, isPinned: false, nextChangeAt: null };
  }
}
