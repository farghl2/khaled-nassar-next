import type { ClockPort } from "@/server/platform/clock/clock.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { BriefRepository } from "../domain/brief-repository";
import { loadBrief } from "./brief-support";
import type { BriefView, BriefViews } from "./brief-views";
import { MANAGE_BRIEF } from "./permissions";
import type { PublishDueBriefs } from "./publish-due-briefs.use-case";

/** The brief editor's view (spec 06 §4.1). A due scheduled brief is settled first, so it never shows a stale "Scheduled". */
export class GetBrief {
  constructor(
    private readonly briefs: BriefRepository,
    private readonly publishDue: PublishDueBriefs,
    private readonly views: BriefViews,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, id: string): Promise<BriefView> {
    requirePermission(actor, MANAGE_BRIEF);
    let brief = await loadBrief(this.briefs, id);
    if (brief.props.status === "scheduled" && brief.isPublicAt(this.clock.now())) {
      await this.publishDue.execute({ ids: [id] });
      brief = await loadBrief(this.briefs, id);
    }
    return this.views.view(brief, this.clock.now());
  }
}
