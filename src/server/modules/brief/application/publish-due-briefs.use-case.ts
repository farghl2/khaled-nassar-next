import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import type { BriefRepository } from "../domain/brief-repository";
import type { AfterBriefChange } from "./brief-support";

const BATCH = 50;

/**
 * Marks scheduled briefs whose time has come as published (F-S04, spec 06 §2.7 B), each in its own
 * transaction with its row locked (FOR UPDATE SKIP LOCKED), so two runs at once publish each brief once.
 * Readers already see a due brief without it (§2.7 A); this carries the side effects: the status, the
 * audit entry, the page refresh, IndexNow and reader notifications. Runs from the per-minute and nightly
 * cron routes, and when the dashboard opens or lists briefs (`ids` limits it to those).
 */
export class PublishDueBriefs {
  constructor(
    private readonly briefs: BriefRepository,
    private readonly after: AfterBriefChange,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly clock: ClockPort,
  ) {}

  async execute(input: { ids?: readonly string[] } = {}): Promise<{ published: number }> {
    let published = 0;
    while (published < BATCH) {
      const brief = await this.tx.run(async () => {
        const [due] = await this.briefs.findDue(this.clock.now(), { ...(input.ids ? { ids: input.ids } : {}), limit: 1 });
        if (!due?.publishDue(this.clock.now())) return null;
        await this.briefs.save(due);
        await this.audit.record({ actorId: null, action: "brief_published", entityType: "daily_brief", entityId: due.id, details: { onSchedule: true } });
        return due;
      });
      if (!brief) break;
      published += 1;
      await this.after.published(brief);
    }
    return { published };
  }
}
