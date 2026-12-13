import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import { kuwaitTimeOn } from "../domain/brief-date";
import { briefFieldInvalid } from "../domain/brief-errors";
import type { BriefRepository } from "../domain/brief-repository";
import { type AfterBriefChange, loadBrief } from "./brief-support";
import type { BriefView, BriefViews } from "./brief-views";
import { MANAGE_BRIEF } from "./permissions";
import type { BriefChecklist, BriefSettings, ChecklistAnswer } from "./ports/brief-ports";

/** Scheduling, publishing and taking back a brief (spec 06 §4.1). Each writes its audit entry in the same transaction. */

export type ChecklistInput = { checklist: ChecklistAnswer[]; confirmRisky?: boolean };

/** Schedules the brief (default: its day at the usual time), after the short breaking checklist (spec 06 §2.10). */
export class ScheduleBrief {
  constructor(
    private readonly briefs: BriefRepository,
    private readonly checklist: BriefChecklist,
    private readonly settings: BriefSettings,
    private readonly views: BriefViews,
    private readonly after: AfterBriefChange,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, id: string, input: ChecklistInput & { scheduledAt?: string }): Promise<BriefView> {
    requirePermission(actor, MANAGE_BRIEF);
    const now = this.clock.now();
    const brief = await this.tx.run(async () => {
      const loaded = await loadBrief(this.briefs, id);
      const at = input.scheduledAt ? new Date(input.scheduledAt) : kuwaitTimeOn(loaded.props.briefDate.value, await this.settings.usualTime());
      if (Number.isNaN(at.getTime())) throw briefFieldInvalid("scheduledAt", "invalid", "Choose a time");
      loaded.schedule(at, now);
      const { answers, risky } = await this.checklist.check({ answers: input.checklist, confirmRisky: input.confirmRisky === true });
      await this.briefs.save(loaded);
      await this.audit.record({
        actorId: actor.id,
        action: "brief_scheduled",
        entityType: "daily_brief",
        entityId: loaded.id,
        details: { scheduledAt: at.toISOString(), answers, risky },
      });
      return loaded;
    });
    // The public pages' cache lifetime ends at the next scheduled time, which just changed (spec 06 §7).
    await this.after.changed(brief);
    return this.views.view(brief, now);
  }
}

/** Takes a scheduled brief that isn't due yet back to a draft. */
export class CancelBriefSchedule {
  constructor(
    private readonly briefs: BriefRepository,
    private readonly views: BriefViews,
    private readonly after: AfterBriefChange,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, id: string): Promise<BriefView> {
    requirePermission(actor, MANAGE_BRIEF);
    const now = this.clock.now();
    const brief = await this.tx.run(async () => {
      const loaded = await loadBrief(this.briefs, id);
      const scheduledAt = loaded.props.scheduledAt;
      loaded.cancelSchedule(now);
      await this.briefs.save(loaded);
      await this.audit.record({ actorId: actor.id, action: "brief_schedule_cancelled", entityType: "daily_brief", entityId: loaded.id, details: { scheduledAt: scheduledAt?.toISOString() ?? null } });
      return loaded;
    });
    await this.after.changed(brief);
    return this.views.view(brief, now);
  }
}

/** "Publish now", after the short breaking checklist; then search engines and readers are told. */
export class PublishBrief {
  constructor(
    private readonly briefs: BriefRepository,
    private readonly checklist: BriefChecklist,
    private readonly views: BriefViews,
    private readonly after: AfterBriefChange,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, id: string, input: ChecklistInput): Promise<BriefView> {
    requirePermission(actor, MANAGE_BRIEF);
    const now = this.clock.now();
    const brief = await this.tx.run(async () => {
      const loaded = await loadBrief(this.briefs, id);
      loaded.publish(now);
      const { answers, risky } = await this.checklist.check({ answers: input.checklist, confirmRisky: input.confirmRisky === true });
      await this.briefs.save(loaded);
      await this.audit.record({ actorId: actor.id, action: "brief_published", entityType: "daily_brief", entityId: loaded.id, details: { answers, risky } });
      return loaded;
    });
    await this.after.published(brief);
    return this.views.view(brief, now);
  }
}

/** Takes a published brief off the site, back to a draft. */
export class UnpublishBrief {
  constructor(
    private readonly briefs: BriefRepository,
    private readonly views: BriefViews,
    private readonly after: AfterBriefChange,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, id: string): Promise<BriefView> {
    requirePermission(actor, MANAGE_BRIEF);
    const now = this.clock.now();
    const brief = await this.tx.run(async () => {
      const loaded = await loadBrief(this.briefs, id);
      loaded.unpublish(now);
      await this.briefs.save(loaded);
      await this.audit.record({ actorId: actor.id, action: "brief_unpublished", entityType: "daily_brief", entityId: loaded.id });
      return loaded;
    });
    await this.after.changed(brief);
    return this.views.view(brief, now);
  }
}
