import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { PageRevalidator } from "@/server/platform/cache-revalidation/page-revalidator.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { Language } from "../domain/home-pin";
import type { HomePinRepository } from "../domain/home-pin-repository";
import { leadStoryTags, pinDetails } from "./lead-story-views";
import { MANAGE_LEAD_STORY } from "./permissions";

/**
 * "Remove pin" (spec 06 §4.2): the home page shows the newest article again. Removing when nothing is
 * pinned does nothing, so a repeated tap is harmless.
 */
export class RemoveLeadStoryPin {
  constructor(
    private readonly pins: HomePinRepository,
    private readonly pages: PageRevalidator,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
  ) {}

  async execute(actor: Actor, language: Language): Promise<void> {
    requirePermission(actor, MANAGE_LEAD_STORY);
    const removed = await this.tx.run(async () => {
      const pin = await this.pins.remove(language);
      if (pin) {
        await this.audit.record({
          actorId: actor.id,
          action: "home_pin_removed",
          entityType: "home_pin",
          entityId: pin.props.articleId,
          details: { language, ...pinDetails(pin) },
        });
      }
      return pin;
    });
    if (removed) await this.pages.revalidate(leadStoryTags(language));
  }
}
