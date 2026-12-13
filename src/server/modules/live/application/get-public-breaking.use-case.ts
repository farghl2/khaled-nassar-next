import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { BreakingAlertRepository } from "../domain/breaking-alert-repository";
import type { Language } from "../domain/home-pin";
import type { BreakingViews, PublicBreakingView } from "./breaking-views";

/**
 * The banner readers see (R-LIVE-01, spec 06 §4.2): the banner active now in the language, with the
 * article's published title and link. Decided at read time (ADR 016): an ended banner reads as none with
 * nothing written, and one whose article was unpublished reads as none too.
 */
export class GetPublicBreaking {
  constructor(
    private readonly alerts: BreakingAlertRepository,
    private readonly views: BreakingViews,
    private readonly clock: ClockPort,
  ) {}

  async execute(input: { language: Language }): Promise<PublicBreakingView | null> {
    const alert = await this.alerts.findActive(input.language, this.clock.now());
    return alert ? this.views.publicView(alert) : null;
  }
}
