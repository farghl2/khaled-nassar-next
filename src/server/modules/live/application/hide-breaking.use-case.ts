import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { BreakingAlertRepository } from "../domain/breaking-alert-repository";
import { BreakingNotFoundError } from "../domain/breaking-errors";
import { alertDetails } from "./breaking-audit";
import type { BreakingAlertView, BreakingViews } from "./breaking-views";
import { MANAGE_BREAKING } from "./permissions";

/**
 * "Hide now" (spec 06 §4.2): the banner ends now. Readers stop seeing it on their next page or within the
 * 15 seconds the public endpoint is cached; a page already open keeps it until the next navigation (F-R07).
 */
export class HideBreaking {
  constructor(
    private readonly alerts: BreakingAlertRepository,
    private readonly views: BreakingViews,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, id: string): Promise<BreakingAlertView> {
    requirePermission(actor, MANAGE_BREAKING);
    const now = this.clock.now();
    const alert = await this.tx.run(async () => {
      const found = await this.alerts.findById(id);
      if (!found) throw new BreakingNotFoundError();
      found.hide(now);
      await this.alerts.save(found);
      await this.audit.record({ actorId: actor.id, action: "breaking_hidden", entityType: "breaking_alert", entityId: found.id, details: { ...alertDetails(found), reason: "hidden_by_staff" } });
      return found;
    });
    return this.views.view(alert, now);
  }
}
