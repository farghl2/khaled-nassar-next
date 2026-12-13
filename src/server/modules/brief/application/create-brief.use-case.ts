import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import type { IdGenerator } from "@/server/platform/ids/id-generator.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import { BriefDate } from "../domain/brief-date";
import { BriefExistsError } from "../domain/brief-errors";
import type { BriefRepository } from "../domain/brief-repository";
import { DailyBrief, type Language } from "../domain/daily-brief";
import type { BriefView, BriefViews } from "./brief-views";
import { MANAGE_BRIEF } from "./permissions";

export type CreateBriefInput = { language: Language; briefDate?: string };

/** Starts the brief of a language and day (today by default) as an empty draft (A-BRIEF-01, spec 06 §4.1). */
export class CreateBrief {
  constructor(
    private readonly briefs: BriefRepository,
    private readonly views: BriefViews,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly clock: ClockPort,
    private readonly ids: IdGenerator,
  ) {}

  async execute(actor: Actor, input: CreateBriefInput): Promise<BriefView> {
    requirePermission(actor, MANAGE_BRIEF);
    const now = this.clock.now();
    const briefDate = input.briefDate ? BriefDate.parse(input.briefDate, now) : BriefDate.today(now);
    const brief = await this.tx.run(async () => {
      const existing = await this.briefs.findByLanguageAndDate(input.language, briefDate);
      if (existing) throw new BriefExistsError(existing.id);
      const created = DailyBrief.create({ id: this.ids.newId(), language: input.language, briefDate, createdBy: actor.id, now });
      await this.briefs.save(created);
      await this.audit.record({ actorId: actor.id, action: "brief_created", entityType: "daily_brief", entityId: created.id, details: { language: input.language, briefDate: briefDate.value } });
      return created;
    });
    return this.views.view(brief, now);
  }
}
