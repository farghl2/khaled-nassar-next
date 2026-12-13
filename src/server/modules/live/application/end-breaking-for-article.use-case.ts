import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import type { BreakingAlertRepository } from "../domain/breaking-alert-repository";
import type { Language } from "../domain/home-pin";
import { alertDetails } from "./breaking-audit";
import type { FailureReporter } from "./ports/live-ports";

export type EndBreakingForArticleInput = {
  articleId: string;
  language: Language;
  /** Who unpublished, archived or changed the article; null for the system. */
  actorId: string | null;
};

/**
 * Spec 03's `BreakingAnnouncements.withdrawn` (spec 06 §4.2): the article left the site in that language
 * (unpublished, archived, or no longer of type breaking), so a banner pointing to it ends now. A banner of
 * another article, or of the other language, stays. Like the start, it runs after the article change has
 * committed and never throws; the public banner hides an unpublished article anyway (GetPublicBreaking).
 */
export class EndBreakingForArticle {
  constructor(
    private readonly alerts: BreakingAlertRepository,
    private readonly failures: FailureReporter,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly clock: ClockPort,
  ) {}

  async execute(input: EndBreakingForArticleInput): Promise<void> {
    try {
      const now = this.clock.now();
      await this.tx.run(async () => {
        const alert = await this.alerts.findActiveByArticle(input.articleId, input.language, now);
        if (!alert) return;
        alert.hide(now);
        await this.alerts.save(alert);
        await this.audit.record({ actorId: input.actorId, action: "breaking_hidden", entityType: "breaking_alert", entityId: alert.id, details: { ...alertDetails(alert), reason: "article_withdrawn" } });
      });
    } catch (error: unknown) {
      this.failures.report(error, { action: "breaking_end_for_article", articleId: input.articleId, language: input.language });
    }
  }
}
