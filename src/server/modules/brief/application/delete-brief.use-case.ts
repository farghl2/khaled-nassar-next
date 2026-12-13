import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { BriefRepository } from "../domain/brief-repository";
import { type AfterBriefChange, loadBrief } from "./brief-support";
import { MANAGE_BRIEF } from "./permissions";
import type { BriefMedia } from "./ports/brief-ports";

/**
 * Deletes a draft or a scheduled brief that isn't due yet, with its items and audio usage (spec 06 §4.1).
 * A brief readers have seen is unpublished instead.
 */
export class DeleteBrief {
  constructor(
    private readonly briefs: BriefRepository,
    private readonly media: BriefMedia,
    private readonly after: AfterBriefChange,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, id: string): Promise<void> {
    requirePermission(actor, MANAGE_BRIEF);
    const brief = await this.tx.run(async () => {
      const loaded = await loadBrief(this.briefs, id);
      loaded.assertDeletable(this.clock.now());
      await this.media.recordAudio(id, []);
      await this.briefs.delete(id);
      await this.audit.record({
        actorId: actor.id,
        action: "brief_deleted",
        entityType: "daily_brief",
        entityId: id,
        details: { language: loaded.props.language, briefDate: loaded.props.briefDate.value, status: loaded.props.status },
      });
      return loaded;
    });
    // A scheduled brief set when the public pages change next; they no longer wait for it.
    if (brief.props.status === "scheduled") await this.after.changed(brief);
  }
}
