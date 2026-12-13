import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import type { IdGenerator } from "@/server/platform/ids/id-generator.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import { BreakingAlert } from "../domain/breaking-alert";
import type { BreakingAlertRepository } from "../domain/breaking-alert-repository";
import { BreakingActiveError, BreakingTargetInvalidError } from "../domain/breaking-errors";
import type { Language } from "../domain/home-pin";
import { alertDetails } from "./breaking-audit";
import { assertBreakingArticle, assertLiveCoverage } from "./breaking-targets";
import type { BreakingAlertView, BreakingViews } from "./breaking-views";
import { MANAGE_BREAKING } from "./permissions";
import type { LiveCoverageLookup, PublishedArticles } from "./ports/live-ports";

export type ShowBreakingInput = {
  language: Language;
  articleId?: string;
  liveCoverageId?: string;
  durationHours?: number;
  endsAt?: Date;
  /** The journalist confirmed "Replace?" (spec 06 §2.5): without it an active banner answers BREAKING_ACTIVE. */
  replaceCurrent?: boolean;
};

/**
 * "Show banner" on the banner screen (A-LIVE-01, spec 06 §4.2): for a breaking article published in the
 * language and/or a live coverage. Only this screen asks before replacing; publishing replaces at once.
 * Breaking changes refresh no page: the public endpoint is only CDN-cached for 15 s (§7).
 */
export class ShowBreaking {
  constructor(
    private readonly alerts: BreakingAlertRepository,
    private readonly articles: PublishedArticles,
    private readonly coverages: LiveCoverageLookup,
    private readonly views: BreakingViews,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly ids: IdGenerator,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, input: ShowBreakingInput): Promise<BreakingAlertView> {
    requirePermission(actor, MANAGE_BREAKING);
    if (!input.articleId && !input.liveCoverageId) throw new BreakingTargetInvalidError();
    if (input.articleId) await assertBreakingArticle(this.articles, input.articleId, input.language);
    if (input.liveCoverageId) await assertLiveCoverage(this.coverages, input.liveCoverageId, input.language);
    const now = this.clock.now();
    const alert = BreakingAlert.start({
      id: this.ids.newId(),
      language: input.language,
      articleId: input.articleId ?? null,
      liveCoverageId: input.liveCoverageId ?? null,
      length: { ...(input.durationHours !== undefined ? { durationHours: input.durationHours } : {}), ...(input.endsAt ? { endsAt: input.endsAt } : {}) },
      createdBy: actor.id,
      now,
    });

    await this.tx.run(async () => {
      const current = await this.alerts.findActive(input.language, now, { lock: true });
      if (current && !input.replaceCurrent) throw new BreakingActiveError(await this.views.view(current, now));
      if (current) {
        current.endForReplacement(now);
        await this.alerts.save(current);
        await this.audit.record({ actorId: actor.id, action: "breaking_replaced", entityType: "breaking_alert", entityId: current.id, details: { ...alertDetails(current), replacedBy: alert.id } });
      }
      await this.alerts.save(alert);
      await this.audit.record({ actorId: actor.id, action: "breaking_started", entityType: "breaking_alert", entityId: alert.id, details: { ...alertDetails(alert), source: "banner_screen" } });
    });
    return this.views.view(alert, now);
  }
}
