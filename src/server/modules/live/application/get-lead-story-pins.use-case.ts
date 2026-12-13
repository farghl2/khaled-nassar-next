import type { ClockPort } from "@/server/platform/clock/clock.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { HomePinRepository } from "../domain/home-pin-repository";
import { LANGUAGES, type LeadStoryPinView, pinnedCard, pinView } from "./lead-story-views";
import { MANAGE_LEAD_STORY } from "./permissions";
import type { PublishedArticles } from "./ports/live-ports";

/** The pin of each language that has one, ended or not, with its article and whether it is in effect now. */
export class GetLeadStoryPins {
  constructor(
    private readonly pins: HomePinRepository,
    private readonly articles: PublishedArticles,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor): Promise<LeadStoryPinView[]> {
    requirePermission(actor, MANAGE_LEAD_STORY);
    const now = this.clock.now();
    const views: LeadStoryPinView[] = [];
    for (const language of LANGUAGES) {
      const pin = await this.pins.current(language);
      if (pin) views.push(pinView(pin, await pinnedCard(this.articles, pin.props.articleId, language), now));
    }
    return views;
  }
}
