import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import type { IdGenerator } from "@/server/platform/ids/id-generator.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { ReviewRepository, WorkRepository } from "../domain/repositories";
import { Work, type WorkFields } from "../domain/work";
import { OrderMismatchError, WorkNotFoundError } from "../domain/works-errors";
import type { PublicWorksRefresh, WorkMedia } from "./ports/works-ports";
import { workTitle, workView, type WorkView } from "./work-views";

/** Works need `worksEdit` (A-WORK-01, Works group). */
const WORKS_EDIT = "worksEdit" as const;

export type WorksDeps = {
  works: WorkRepository;
  reviews: ReviewRepository;
  media: WorkMedia;
  refresh: PublicWorksRefresh;
  audit: AuditLog;
  tx: TransactionRunner;
  clock: ClockPort;
  ids: IdGenerator;
};

async function load(works: WorkRepository, id: string): Promise<Work> {
  const found = await works.findById(id);
  if (!found) throw new WorkNotFoundError();
  return found;
}

async function viewOf(deps: WorksDeps, work: Work): Promise<WorkView> {
  const covers = await deps.media.covers(work.props.coverMediaId ? [work.props.coverMediaId] : []);
  return workView(work, covers, await deps.reviews.countForWork(work.id));
}

/** The same ids as now, in any order: anything else means the list changed since it was loaded. */
export function assertSameIds(current: readonly string[], sent: readonly string[]): void {
  const known = new Set(current);
  if (sent.length !== known.size || new Set(sent).size !== sent.length || sent.some((id) => !known.has(id))) throw new OrderMismatchError();
}

/** GET /api/works: every work by position, with covers and how many reviews each has. */
export class ListWorks {
  constructor(private readonly deps: WorksDeps) {}

  async execute(actor: Actor): Promise<WorkView[]> {
    requirePermission(actor, WORKS_EDIT);
    const works = await this.deps.works.listAll();
    const coverIds = works.flatMap((work) => (work.props.coverMediaId ? [work.props.coverMediaId] : []));
    const [covers, counts] = await Promise.all([this.deps.media.covers(coverIds), this.deps.reviews.countByWork()]);
    return works.map((work) => workView(work, covers, counts.get(work.id) ?? 0));
  }
}

/** GET /api/works/{id} */
export class GetWork {
  constructor(private readonly deps: WorksDeps) {}

  async execute(actor: Actor, input: { id: string }): Promise<WorkView> {
    requirePermission(actor, WORKS_EDIT);
    return viewOf(this.deps, await load(this.deps.works, input.id));
  }
}

/** POST /api/works: the new work goes to the top of the list (spec 10 §2.4). */
export class CreateWork {
  constructor(private readonly deps: WorksDeps) {}

  async execute(actor: Actor, fields: WorkFields): Promise<WorkView> {
    requirePermission(actor, WORKS_EDIT);
    const work = Work.create({ id: this.deps.ids.newId(), fields, position: 0, createdBy: actor.id, now: this.deps.clock.now() });
    if (work.props.coverMediaId) await this.deps.media.assertCoverUsable(work.props.coverMediaId);
    await this.deps.tx.run(async () => {
      await this.deps.works.shiftDown();
      await this.deps.works.save(work);
      await this.deps.media.recordCover(work.id, work.props.coverMediaId ? [work.props.coverMediaId] : []);
      await this.deps.audit.record({ actorId: actor.id, action: "work_created", entityType: "work", entityId: work.id, details: { title: workTitle(work) } });
    });
    await this.deps.refresh.worksChanged();
    return viewOf(this.deps, work);
  }
}

export type UpdateWorkInput = { id: string } & ({ fields: WorkFields } | { flags: { isVisible?: boolean; isFeatured?: boolean } });

/** PATCH /api/works/{id}: the whole form, or only the list's switches. */
export class UpdateWork {
  constructor(private readonly deps: WorksDeps) {}

  async execute(actor: Actor, input: UpdateWorkInput): Promise<WorkView> {
    requirePermission(actor, WORKS_EDIT);
    const now = this.deps.clock.now();
    const work = await load(this.deps.works, input.id);
    const coverBefore = work.props.coverMediaId;
    if ("fields" in input) work.update(input.fields, now);
    else work.setFlags(input.flags, now);
    const cover = work.props.coverMediaId;
    if (cover && cover !== coverBefore) await this.deps.media.assertCoverUsable(cover);
    await this.deps.tx.run(async () => {
      await this.deps.works.save(work);
      if (cover !== coverBefore) await this.deps.media.recordCover(work.id, cover ? [cover] : []);
      await this.deps.audit.record({ actorId: actor.id, action: "work_updated", entityType: "work", entityId: work.id, details: "flags" in input ? input.flags : { title: workTitle(work) } });
    });
    await this.deps.refresh.worksChanged();
    return viewOf(this.deps, work);
  }
}

/** PUT /api/works/order: drag on desktop, up/down on phones. */
export class ReorderWorks {
  constructor(private readonly deps: WorksDeps) {}

  async execute(actor: Actor, input: { ids: readonly string[] }): Promise<void> {
    requirePermission(actor, WORKS_EDIT);
    await this.deps.tx.run(async () => {
      assertSameIds((await this.deps.works.listAll()).map((work) => work.id), input.ids);
      await this.deps.works.setPositions(input.ids);
      await this.deps.audit.record({ actorId: actor.id, action: "works_reordered", entityType: "work", details: { count: input.ids.length } });
    });
    await this.deps.refresh.worksChanged();
  }
}

/** DELETE /api/works/{id}: its reviews stay, without their book link (the database sets work_id to null). */
export class DeleteWork {
  constructor(private readonly deps: WorksDeps) {}

  async execute(actor: Actor, input: { id: string }): Promise<{ unlinkedReviews: number }> {
    requirePermission(actor, WORKS_EDIT);
    const work = await load(this.deps.works, input.id);
    const unlinkedReviews = await this.deps.reviews.countForWork(work.id);
    await this.deps.tx.run(async () => {
      await this.deps.media.recordCover(work.id, []);
      await this.deps.works.delete(work.id);
      await this.deps.audit.record({ actorId: actor.id, action: "work_deleted", entityType: "work", entityId: work.id, details: { title: workTitle(work), unlinkedReviews } });
    });
    await this.deps.refresh.worksChanged();
    return { unlinkedReviews };
  }
}
