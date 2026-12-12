import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { LeadStoryPins } from "./ports/site-settings-ports";

export type LeadStoryView = { language: "ar" | "en"; articleId: string; title: string | null; pinnedUntil: string | null };

/**
 * The lead story pinned per language, read-only on the Navigation screen (spec 08 §2.0, §8.1). Pinning
 * and its expiry come with spec 06; until then there is usually nothing pinned and the card is hidden.
 */
export class ListLeadStories {
  constructor(private readonly pins: LeadStoryPins) {}

  async execute(actor: Actor): Promise<LeadStoryView[]> {
    requirePermission(actor, "siteNav");
    const pins = await this.pins.current();
    return pins.map((pin) => ({ language: pin.language, articleId: pin.articleId, title: pin.title, pinnedUntil: pin.pinnedUntil?.toISOString() ?? null }));
  }
}
