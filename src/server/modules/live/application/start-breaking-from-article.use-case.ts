import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import type { IdGenerator } from "@/server/platform/ids/id-generator.port";
import { BreakingAlert } from "../domain/breaking-alert";
import type { BreakingAlertRepository } from "../domain/breaking-alert-repository";
import type { Language } from "../domain/home-pin";
import { alertDetails } from "./breaking-audit";
import type { BreakingNotifications, FailureReporter } from "./ports/live-ports";

export type StartBreakingFromArticleInput = {
  articleId: string;
  language: Language;
  /** null for a scheduled publish: audited as the system. */
  actorId: string | null;
};

/**
 * Spec 03's `BreakingAnnouncements.published` (spec 06 §4.2): a breaking article went public, so the banner
 * shows it for 6 hours, replacing any banner in that language (newest wins, §2.5). Runs after the publish
 * has committed, in its own transaction. It never throws: a failure is reported, the article stays
 * published, and the banner screen offers "Show banner" (§2.0).
 */
export class StartBreakingFromArticle {
  constructor(
    private readonly alerts: BreakingAlertRepository,
    private readonly notifications: BreakingNotifications,
    private readonly failures: FailureReporter,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly ids: IdGenerator,
    private readonly clock: ClockPort,
  ) {}

  async execute(input: StartBreakingFromArticleInput): Promise<BreakingAlert | null> {
    try {
      const now = this.clock.now();
      const alert = await this.tx.run(async () => {
        const current = await this.alerts.findActive(input.language, now, { lock: true });
        if (current) {
          current.endForReplacement(now);
          await this.alerts.save(current);
          await this.audit.record({ actorId: input.actorId, action: "breaking_replaced", entityType: "breaking_alert", entityId: current.id, details: { ...alertDetails(current), replacedByArticleId: input.articleId } });
        }
        const started = BreakingAlert.start({ id: this.ids.newId(), language: input.language, articleId: input.articleId, liveCoverageId: null, length: {}, createdBy: input.actorId, now });
        await this.alerts.save(started);
        await this.audit.record({ actorId: input.actorId, action: "breaking_started", entityType: "breaking_alert", entityId: started.id, details: { ...alertDetails(started), source: "article_published" } });
        return started;
      });
      await this.notifications.breakingStarted({ id: alert.id, language: alert.props.language, articleId: alert.props.articleId });
      return alert;
    } catch (error: unknown) {
      this.failures.report(error, { action: "breaking_start_from_article", articleId: input.articleId, language: input.language });
      return null;
    }
  }
}
