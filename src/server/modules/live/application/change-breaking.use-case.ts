import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { BreakingAlertRepository } from "../domain/breaking-alert-repository";
import { BreakingNotActiveError, BreakingNotFoundError } from "../domain/breaking-errors";
import { alertDetails } from "./breaking-audit";
import { assertLiveCoverage } from "./breaking-targets";
import type { BreakingAlertView, BreakingViews } from "./breaking-views";
import { MANAGE_BREAKING } from "./permissions";
import type { LiveCoverageLookup } from "./ports/live-ports";

export type ChangeBreakingInput = {
  /** A chip: that many hours from now. */
  durationHours?: number;
  /** Or an exact end. */
  endsAt?: Date;
  /** Point to a live coverage, or `null` to point back to the article alone. Leave out to keep it. */
  liveCoverageId?: string | null;
};

/**
 * The banner controls (spec 06 §4.2, §8.1): a new end or a live coverage for an active banner. The 72-hour
 * limit counts from when the banner started. Audited with the old and the new values.
 */
export class ChangeBreaking {
  constructor(
    private readonly alerts: BreakingAlertRepository,
    private readonly coverages: LiveCoverageLookup,
    private readonly views: BreakingViews,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, id: string, input: ChangeBreakingInput): Promise<BreakingAlertView> {
    requirePermission(actor, MANAGE_BREAKING);
    const now = this.clock.now();
    const alert = await this.tx.run(async () => {
      const found = await this.alerts.findById(id);
      if (!found) throw new BreakingNotFoundError();
      if (!found.isActiveAt(now)) throw new BreakingNotActiveError();
      const before = alertDetails(found);
      if (input.durationHours !== undefined || input.endsAt) {
        found.changeLength({ ...(input.durationHours !== undefined ? { durationHours: input.durationHours } : {}), ...(input.endsAt ? { endsAt: input.endsAt } : {}) }, now);
      }
      if (input.liveCoverageId !== undefined) {
        if (input.liveCoverageId) await assertLiveCoverage(this.coverages, input.liveCoverageId, found.props.language);
        found.pointTo(input.liveCoverageId, now);
      }
      await this.alerts.save(found);
      await this.audit.record({ actorId: actor.id, action: "breaking_changed", entityType: "breaking_alert", entityId: found.id, details: { before, after: alertDetails(found) } });
      return found;
    });
    return this.views.view(alert, now);
  }
}
