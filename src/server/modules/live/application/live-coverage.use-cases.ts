import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { PageRevalidator } from "@/server/platform/cache-revalidation/page-revalidator.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import type { IdGenerator } from "@/server/platform/ids/id-generator.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import { BreakingAlert } from "../domain/breaking-alert";
import type { BreakingAlertRepository } from "../domain/breaking-alert-repository";
import type { Language } from "../domain/home-pin";
import { LiveCoverage } from "../domain/live-coverage";
import type { LiveCoverageRepository } from "../domain/live-coverage-repository";
import { LiveInvalidError } from "../domain/live-errors";
import { alertDetails } from "./breaking-audit";
import { assertSlugFree, coverageView, liveTags, loadCoverage, type LiveCoverageView } from "./live-views";
import { MANAGE_BREAKING, MANAGE_LIVE } from "./permissions";
import type { LiveIndexNow, PublishedArticles } from "./ports/live-ports";

const coverageDetails = (coverage: LiveCoverage) => ({ language: coverage.props.language, slug: coverage.props.slug, title: coverage.props.title });

export type StartLiveCoverageInput = {
  language: Language;
  title: string;
  slug: string;
  pinnedSummary: string;
  articleId?: string;
  /** "Point the breaking banner here" (needs `breaking`): the active banner points here, or a new one starts. */
  pointBanner?: boolean;
  bannerDurationHours?: number;
};

/** "Start live coverage" (A-LIVE-02, F-J10, spec 06 §4.2): public at once, optionally on the breaking banner. */
export class StartLiveCoverage {
  constructor(
    private readonly coverages: LiveCoverageRepository,
    private readonly alerts: BreakingAlertRepository,
    private readonly articles: PublishedArticles,
    private readonly pages: PageRevalidator,
    private readonly indexNow: LiveIndexNow,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly ids: IdGenerator,
    private readonly clock: ClockPort,
    private readonly siteUrl: string,
  ) {}

  async execute(actor: Actor, input: StartLiveCoverageInput): Promise<LiveCoverageView> {
    requirePermission(actor, MANAGE_LIVE);
    if (input.pointBanner) requirePermission(actor, MANAGE_BREAKING);
    const now = this.clock.now();
    const coverage = LiveCoverage.start({ id: this.ids.newId(), slug: input.slug, language: input.language, title: input.title, pinnedSummary: input.pinnedSummary, articleId: input.articleId ?? null, createdBy: actor.id, now });
    if (input.articleId && (await this.articles.cardsByIds({ ids: [input.articleId], language: input.language })).length === 0) throw new LiveInvalidError("articleId");
    await assertSlugFree(this.coverages, coverage.props.slug);

    await this.tx.run(async () => {
      await this.coverages.save(coverage);
      await this.audit.record({ actorId: actor.id, action: "live_started", entityType: "live_coverage", entityId: coverage.id, details: coverageDetails(coverage) });
      if (input.pointBanner) await this.pointBanner(actor, coverage, input.bannerDurationHours, now);
    });
    await this.pages.revalidate(liveTags(coverage));
    await this.indexNow.submit([`${this.siteUrl}${coverageView(coverage).href}`]);
    return coverageView(coverage);
  }

  /** The active banner in the language points here; with none, a new banner starts for the coverage. */
  private async pointBanner(actor: Actor, coverage: LiveCoverage, durationHours: number | undefined, now: Date): Promise<void> {
    const current = await this.alerts.findActive(coverage.props.language, now, { lock: true });
    if (current) {
      current.pointTo(coverage.id, now);
      await this.alerts.save(current);
      await this.audit.record({ actorId: actor.id, action: "breaking_changed", entityType: "breaking_alert", entityId: current.id, details: { ...alertDetails(current), source: "live_start" } });
      return;
    }
    const alert = BreakingAlert.start({ id: this.ids.newId(), language: coverage.props.language, articleId: null, liveCoverageId: coverage.id, length: durationHours !== undefined ? { durationHours } : {}, createdBy: actor.id, now });
    await this.alerts.save(alert);
    await this.audit.record({ actorId: actor.id, action: "breaking_started", entityType: "breaking_alert", entityId: alert.id, details: { ...alertDetails(alert), source: "live_start" } });
  }
}

/** Edit the title and/or pinned summary of a live coverage (spec 06 §4.2 UpdateLiveCoverage). */
export class UpdateLiveCoverage {
  constructor(
    private readonly coverages: LiveCoverageRepository,
    private readonly pages: PageRevalidator,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, input: { id: string; title?: string; pinnedSummary?: string }): Promise<LiveCoverageView> {
    requirePermission(actor, MANAGE_LIVE);
    const coverage = await loadCoverage(this.coverages, input.id);
    const before = { title: coverage.props.title, pinnedSummary: coverage.props.pinnedSummary };
    coverage.edit({ title: input.title, pinnedSummary: input.pinnedSummary }, this.clock.now());
    await this.tx.run(async () => {
      await this.coverages.save(coverage);
      await this.audit.record({ actorId: actor.id, action: "live_summary_updated", entityType: "live_coverage", entityId: coverage.id, details: { before, after: { title: coverage.props.title, pinnedSummary: coverage.props.pinnedSummary } } });
    });
    await this.pages.revalidate(liveTags(coverage));
    return coverageView(coverage);
  }
}

/**
 * "End coverage" (spec 06 §4.2): live → ended. By default it also hides an active banner that points here,
 * which needs `breaking`; `hideBanner: false` leaves the banner on.
 */
export class EndLiveCoverage {
  constructor(
    private readonly coverages: LiveCoverageRepository,
    private readonly alerts: BreakingAlertRepository,
    private readonly pages: PageRevalidator,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, input: { id: string; hideBanner?: boolean }): Promise<LiveCoverageView> {
    requirePermission(actor, MANAGE_LIVE);
    const coverage = await loadCoverage(this.coverages, input.id);
    const now = this.clock.now();
    coverage.end(now);
    await this.tx.run(async () => {
      // The banner pointing here is checked first: without `breaking` nothing changes, not even the coverage.
      const active = input.hideBanner === false ? null : await this.alerts.findActive(coverage.props.language, now, { lock: true });
      const alert = active?.props.liveCoverageId === coverage.id ? active : null;
      if (alert) requirePermission(actor, MANAGE_BREAKING);
      await this.coverages.save(coverage);
      await this.audit.record({ actorId: actor.id, action: "live_ended", entityType: "live_coverage", entityId: coverage.id, details: coverageDetails(coverage) });
      if (!alert) return;
      alert.hide(now);
      await this.alerts.save(alert);
      await this.audit.record({ actorId: actor.id, action: "breaking_hidden", entityType: "breaking_alert", entityId: alert.id, details: { ...alertDetails(alert), source: "live_end" } });
    });
    await this.pages.revalidate(liveTags(coverage));
    return coverageView(coverage);
  }
}
