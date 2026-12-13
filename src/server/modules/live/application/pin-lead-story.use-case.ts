import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { PageRevalidator } from "@/server/platform/cache-revalidation/page-revalidator.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import { HomePin, type Language } from "../domain/home-pin";
import type { HomePinRepository } from "../domain/home-pin-repository";
import { LeadStoryTargetInvalidError } from "../domain/lead-story-errors";
import { leadStoryTags, type LeadStoryPinView, pinDetails, pinnedCard, pinView } from "./lead-story-views";
import { MANAGE_LEAD_STORY } from "./permissions";
import type { PublishedArticles } from "./ports/live-ports";

export type PinLeadStoryInput = { language: Language; articleId: string; pinnedUntil: Date | null };

/**
 * Puts an article on top of the home page in one language, until a time or until removed (R-HOME-04,
 * spec 06 §4.2). Replaces the language's pin. The audit entry keeps the previous pin; pins are content,
 * so there is no settings history entry.
 */
export class PinLeadStory {
  constructor(
    private readonly pins: HomePinRepository,
    private readonly articles: PublishedArticles,
    private readonly pages: PageRevalidator,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, input: PinLeadStoryInput): Promise<LeadStoryPinView> {
    requirePermission(actor, MANAGE_LEAD_STORY);
    const card = await pinnedCard(this.articles, input.articleId, input.language);
    if (!card) throw new LeadStoryTargetInvalidError();
    const now = this.clock.now();
    const pin = HomePin.create({ language: input.language, articleId: input.articleId, pinnedUntil: input.pinnedUntil, pinnedBy: actor.id, now });

    await this.tx.run(async () => {
      const previous = await this.pins.current(input.language);
      await this.pins.set(pin);
      await this.audit.record({
        actorId: actor.id,
        action: "home_pin_set",
        entityType: "home_pin",
        entityId: input.articleId,
        details: { language: input.language, ...pinDetails(pin), previous: pinDetails(previous) },
      });
    });
    await this.pages.revalidate(leadStoryTags(input.language));
    return pinView(pin, card, now);
  }
}
