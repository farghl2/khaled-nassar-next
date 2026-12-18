import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import type { IdGenerator } from "@/server/platform/ids/id-generator.port";
import { can, requireAnyPermission, requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { ReviewRepository, WorkRepository } from "../domain/repositories";
import { Review, type ReviewFields } from "../domain/review";
import { ReviewNotFoundError, ReviewWorkNotFoundError } from "../domain/works-errors";
import type { PublicWorksRefresh } from "./ports/works-ports";
import { reviewView, workTitle, type ReviewView } from "./work-views";
import { assertSameIds } from "./works.use-cases";

/**
 * Who may do what with reviews (spec 10 §3.2): `reviewsEdit` adds and edits (and records permission), and
 * everything it saves is hidden; `reviewsShow` decides what the site shows (visible, pinned, order).
 */
const EDIT = "reviewsEdit" as const;
const SHOW = "reviewsShow" as const;

export type ReviewsDeps = {
  reviews: ReviewRepository;
  works: WorkRepository;
  refresh: PublicWorksRefresh;
  audit: AuditLog;
  tx: TransactionRunner;
  clock: ClockPort;
  ids: IdGenerator;
};

async function load(reviews: ReviewRepository, id: string): Promise<Review> {
  const found = await reviews.findById(id);
  if (!found) throw new ReviewNotFoundError();
  return found;
}

async function titleOf(works: WorkRepository, workId: string | null): Promise<string | null> {
  if (!workId) return null;
  const work = await works.findById(workId);
  return work ? workTitle(work) : null;
}

async function assertWorkExists(works: WorkRepository, workId: string | null): Promise<void> {
  if (workId && !(await works.findById(workId))) throw new ReviewWorkNotFoundError();
}

/** GET /api/reviews: pinned first, then the saved order. */
export class ListReviews {
  constructor(private readonly deps: ReviewsDeps) {}

  async execute(actor: Actor): Promise<ReviewView[]> {
    requireAnyPermission(actor, [EDIT, SHOW]);
    const [reviews, works] = await Promise.all([this.deps.reviews.listAll(), this.deps.works.listAll()]);
    const titles = new Map(works.map((work) => [work.id, workTitle(work)]));
    return reviews.map((review) => reviewView(review, review.props.workId ? (titles.get(review.props.workId) ?? null) : null));
  }
}

/** GET /api/reviews/{id} */
export class GetReview {
  constructor(private readonly deps: ReviewsDeps) {}

  async execute(actor: Actor, input: { id: string }): Promise<ReviewView> {
    requireAnyPermission(actor, [EDIT, SHOW]);
    const review = await load(this.deps.reviews, input.id);
    return reviewView(review, await titleOf(this.deps.works, review.props.workId));
  }
}

/** POST /api/reviews: saved hidden, unless someone with `reviewsShow` asks for visible (with permission). */
export class CreateReview {
  constructor(private readonly deps: ReviewsDeps) {}

  async execute(actor: Actor, input: { fields: ReviewFields; isVisible?: boolean }): Promise<ReviewView> {
    requirePermission(actor, EDIT);
    if (input.isVisible) requirePermission(actor, SHOW);
    const now = this.deps.clock.now();
    const review = Review.create({ id: this.deps.ids.newId(), fields: input.fields, position: 0, actorId: actor.id, now });
    if (input.isVisible) review.show(now);
    await assertWorkExists(this.deps.works, review.props.workId);
    await this.deps.tx.run(async () => {
      await this.deps.reviews.shiftDown();
      await this.deps.reviews.save(review);
      await this.deps.audit.record({ actorId: actor.id, action: "review_created", entityType: "review", entityId: review.id, details: { visible: review.isVisible } });
    });
    if (review.isVisible) await this.deps.refresh.worksChanged();
    return reviewView(review, await titleOf(this.deps.works, review.props.workId));
  }
}

/**
 * PATCH /api/reviews/{id}: the form. When someone without `reviewsShow` changes what a visible review says,
 * it is hidden again, so the site only shows words someone who may show them approved (spec 10 §3.2).
 */
export class UpdateReview {
  constructor(private readonly deps: ReviewsDeps) {}

  async execute(actor: Actor, input: { id: string; fields: ReviewFields }): Promise<ReviewView> {
    requirePermission(actor, EDIT);
    const now = this.deps.clock.now();
    const review = await load(this.deps.reviews, input.id);
    const wasVisible = review.isVisible;
    const { shownTextChanged } = review.update(input.fields, actor.id, now);
    if (review.isVisible && shownTextChanged && !can(actor, SHOW)) review.hide(now);
    await assertWorkExists(this.deps.works, review.props.workId);
    await this.deps.tx.run(async () => {
      await this.deps.reviews.save(review);
      await this.deps.audit.record({ actorId: actor.id, action: "review_updated", entityType: "review", entityId: review.id, details: { visible: review.isVisible } });
    });
    if (wasVisible || review.isVisible) await this.deps.refresh.worksChanged();
    return reviewView(review, await titleOf(this.deps.works, review.props.workId));
  }
}

/** PATCH /api/reviews/{id}/display: show or hide, pin or unpin (pinning one unpins the other). */
export class SetReviewDisplay {
  constructor(private readonly deps: ReviewsDeps) {}

  async execute(actor: Actor, input: { id: string; isVisible?: boolean; isPinned?: boolean }): Promise<ReviewView> {
    requirePermission(actor, SHOW);
    const now = this.deps.clock.now();
    const review = await load(this.deps.reviews, input.id);
    if (input.isVisible === true) review.show(now);
    if (input.isVisible === false) review.hide(now);
    if (input.isPinned === true) review.pin(now);
    if (input.isPinned === false) review.unpin(now);
    await this.deps.tx.run(async () => {
      if (review.props.isPinned) await this.deps.reviews.unpinOthers(review.id);
      await this.deps.reviews.save(review);
      await this.deps.audit.record({ actorId: actor.id, action: "review_display_changed", entityType: "review", entityId: review.id, details: { visible: review.isVisible, pinned: review.props.isPinned } });
    });
    await this.deps.refresh.worksChanged();
    return reviewView(review, await titleOf(this.deps.works, review.props.workId));
  }
}

/** PUT /api/reviews/order */
export class ReorderReviews {
  constructor(private readonly deps: ReviewsDeps) {}

  async execute(actor: Actor, input: { ids: readonly string[] }): Promise<void> {
    requirePermission(actor, SHOW);
    await this.deps.tx.run(async () => {
      assertSameIds((await this.deps.reviews.listAll()).map((review) => review.id), input.ids);
      await this.deps.reviews.setPositions(input.ids);
      await this.deps.audit.record({ actorId: actor.id, action: "reviews_reordered", entityType: "review", details: { count: input.ids.length } });
    });
    await this.deps.refresh.worksChanged();
  }
}

/** DELETE /api/reviews/{id}: a visible review also needs `reviewsShow`. Logged with the id only. */
export class DeleteReview {
  constructor(private readonly deps: ReviewsDeps) {}

  async execute(actor: Actor, input: { id: string }): Promise<void> {
    requirePermission(actor, EDIT);
    const review = await load(this.deps.reviews, input.id);
    if (review.isVisible) requirePermission(actor, SHOW);
    await this.deps.tx.run(async () => {
      await this.deps.reviews.delete(review.id);
      await this.deps.audit.record({ actorId: actor.id, action: "review_deleted", entityType: "review", entityId: review.id });
    });
    if (review.isVisible) await this.deps.refresh.worksChanged();
  }
}
