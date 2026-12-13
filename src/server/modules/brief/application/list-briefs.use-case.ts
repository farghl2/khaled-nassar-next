import type { ClockPort } from "@/server/platform/clock/clock.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import { BriefDate } from "../domain/brief-date";
import type { BriefListFilter, BriefRepository } from "../domain/brief-repository";
import type { BriefStatus, Language } from "../domain/daily-brief";
import { type BriefListItem, toBriefListItem } from "./brief-views";
import { MANAGE_BRIEF } from "./permissions";
import type { PublishDueBriefs } from "./publish-due-briefs.use-case";

export type ListBriefsInput = { language?: Language; status?: BriefStatus; date?: string; page: number; pageSize: number };

/** The dashboard's brief list, newest day first (spec 06 §4.1). Due scheduled briefs in the page are settled first. */
export class ListBriefs {
  constructor(
    private readonly briefs: BriefRepository,
    private readonly publishDue: PublishDueBriefs,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, input: ListBriefsInput): Promise<{ items: BriefListItem[]; meta: { page: number; pageSize: number; total: number } }> {
    requirePermission(actor, MANAGE_BRIEF);
    const filter: BriefListFilter = {
      ...(input.language ? { language: input.language } : {}),
      ...(input.status ? { status: input.status } : {}),
      ...(input.date ? { date: BriefDate.of(input.date) } : {}),
      page: input.page,
      pageSize: input.pageSize,
    };
    let result = await this.briefs.list(filter);
    const due = result.items.filter((brief) => brief.props.status === "scheduled" && brief.isPublicAt(this.clock.now())).map((brief) => brief.id);
    if (due.length > 0) {
      await this.publishDue.execute({ ids: due });
      result = await this.briefs.list(filter);
    }
    const now = this.clock.now();
    return { items: result.items.map((brief) => toBriefListItem(brief, now)), meta: { page: input.page, pageSize: input.pageSize, total: result.total } };
  }
}
