import type { ClockPort } from "@/server/platform/clock/clock.port";
import { requireAnyPermission, type Actor } from "@/server/platform/permissions/actor";
import type { BreakingAlertRepository } from "../domain/breaking-alert-repository";
import type { Language } from "../domain/home-pin";
import type { BreakingAlertView, BreakingViews } from "./breaking-views";
import { READ_CURRENT_BREAKING } from "./permissions";

/** The banner on now in a language, with its headline, link and end, or null (spec 06 §4.2). */
export class GetCurrentBreaking {
  constructor(
    private readonly alerts: BreakingAlertRepository,
    private readonly views: BreakingViews,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, language: Language): Promise<BreakingAlertView | null> {
    requireAnyPermission(actor, READ_CURRENT_BREAKING);
    const now = this.clock.now();
    const alert = await this.alerts.findActive(language, now);
    return alert ? this.views.view(alert, now) : null;
  }
}
