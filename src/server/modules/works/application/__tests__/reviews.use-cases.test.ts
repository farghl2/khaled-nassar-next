import { describe, expect, it } from "vitest";
import { PermissionDeniedError } from "@/server/platform/errors/application-errors";
import { ReviewNeedsPermissionError, ReviewNotFoundError, ReviewWorkNotFoundError } from "../../domain/works-errors";
import { CreateReview, DeleteReview, GetReview, ListReviews, ReorderReviews, SetReviewDisplay, UpdateReview, type ReviewsDeps } from "../reviews.use-cases";
import { actorWith, reviewFields, seedReview, seedWork, worksKit, type WorksKit } from "./works-test-kit";

const assistant = actorWith(["reviewsEdit"]);
const shower = actorWith(["reviewsEdit", "reviewsShow"]);
const showOnly = actorWith(["reviewsShow"]);
const deps = (kit: WorksKit): ReviewsDeps => kit;

describe("CreateReview (A-WORK-02)", () => {
  it("saves hidden on top, with the permission recorded, and doesn't refresh the site", async () => {
    const kit = worksKit();
    const older = await seedReview(kit);
    const work = await seedWork(kit);
    const view = await new CreateReview(deps(kit)).execute(assistant, { fields: reviewFields({ workId: work.id }) });
    expect(view).toMatchObject({ isVisible: false, hasPermission: true, position: 0, workTitle: "ذاكرة الملح" });
    expect(older.props.position).toBe(1);
    expect(kit.refresh.calls).toBe(0);
  });

  it("can be visible at once only for reviewsShow, and only with permission", async () => {
    const kit = worksKit();
    await expect(new CreateReview(deps(kit)).execute(assistant, { fields: reviewFields(), isVisible: true })).rejects.toThrow(PermissionDeniedError);
    await expect(new CreateReview(deps(kit)).execute(shower, { fields: reviewFields({ hasPermission: false }), isVisible: true })).rejects.toThrow(ReviewNeedsPermissionError);
    const view = await new CreateReview(deps(kit)).execute(shower, { fields: reviewFields(), isVisible: true });
    expect(view.isVisible).toBe(true);
    expect(kit.refresh.calls).toBe(1);
  });

  it("refuses an unknown related work", async () => {
    await expect(new CreateReview(deps(worksKit())).execute(assistant, { fields: reviewFields({ workId: "missing" }) })).rejects.toThrow(ReviewWorkNotFoundError);
  });
});

describe("UpdateReview", () => {
  it("hides a visible review when someone without reviewsShow changes its words", async () => {
    const kit = worksKit();
    const review = await seedReview(kit, {}, { visible: true });
    const view = await new UpdateReview(deps(kit)).execute(assistant, { id: review.id, fields: reviewFields({ quote: { ar: "كلام جديد أطول من عشرة أحرف" } }) });
    expect(view.isVisible).toBe(false);
    expect(kit.refresh.calls).toBe(1);
  });

  it("keeps it visible for reviewsShow, and for a change that isn't shown", async () => {
    const kit = worksKit();
    const review = await seedReview(kit, {}, { visible: true });
    expect((await new UpdateReview(deps(kit)).execute(shower, { id: review.id, fields: reviewFields({ quote: { ar: "كلام جديد أطول من عشرة أحرف" } }) })).isVisible).toBe(true);
    expect((await new UpdateReview(deps(kit)).execute(assistant, { id: review.id, fields: reviewFields({ quote: { ar: "كلام جديد أطول من عشرة أحرف" }, reviewDate: "2026-12-01" }) })).isVisible).toBe(true);
  });

  it("doesn't refresh the site for a hidden review", async () => {
    const kit = worksKit();
    const review = await seedReview(kit);
    await new UpdateReview(deps(kit)).execute(assistant, { id: review.id, fields: reviewFields({ hasPermission: false }) });
    expect(kit.refresh.calls).toBe(0);
    await expect(new UpdateReview(deps(kit)).execute(assistant, { id: "nope", fields: reviewFields() })).rejects.toThrow(ReviewNotFoundError);
  });
});

describe("SetReviewDisplay", () => {
  it("shows, pins one and unpins the other", async () => {
    const kit = worksKit();
    const a = await seedReview(kit, {}, { visible: true, pinned: true });
    const b = await seedReview(kit);
    const display = new SetReviewDisplay(deps(kit));
    await display.execute(showOnly, { id: b.id, isVisible: true, isPinned: true });
    expect(a.props.isPinned).toBe(false);
    expect(b.props).toMatchObject({ isVisible: true, isPinned: true });
    await display.execute(showOnly, { id: b.id, isPinned: false });
    expect(b.props.isPinned).toBe(false);
    await display.execute(showOnly, { id: b.id, isVisible: false });
    expect(b.isVisible).toBe(false);
    expect(kit.audit.actions()).toEqual(["review_display_changed", "review_display_changed", "review_display_changed"]);
  });

  it("refuses showing without permission, and the assistant role", async () => {
    const kit = worksKit();
    const review = await seedReview(kit, { hasPermission: false });
    await expect(new SetReviewDisplay(deps(kit)).execute(showOnly, { id: review.id, isVisible: true })).rejects.toThrow(ReviewNeedsPermissionError);
    await expect(new SetReviewDisplay(deps(kit)).execute(assistant, { id: review.id, isVisible: true })).rejects.toThrow(PermissionDeniedError);
  });
});

describe("ListReviews, GetReview, ReorderReviews, DeleteReview", () => {
  it("lists pinned first with book titles", async () => {
    const kit = worksKit();
    const work = await seedWork(kit);
    const plain = await seedReview(kit);
    const pinned = await seedReview(kit, { workId: work.id }, { visible: true, pinned: true });
    const list = await new ListReviews(deps(kit)).execute(showOnly);
    expect(list.map((review) => [review.id, review.workTitle])).toEqual([
      [pinned.id, "ذاكرة الملح"],
      [plain.id, null],
    ]);
    expect((await new GetReview(deps(kit)).execute(assistant, { id: pinned.id })).workTitle).toBe("ذاكرة الملح");
    expect((await new GetReview(deps(kit)).execute(assistant, { id: plain.id })).workTitle).toBeNull();
    await expect(new ListReviews(deps(kit)).execute(actorWith(["worksEdit"]))).rejects.toThrow(PermissionDeniedError);
  });

  it("reorders with reviewsShow only", async () => {
    const kit = worksKit();
    const a = await seedReview(kit);
    const b = await seedReview(kit);
    await expect(new ReorderReviews(deps(kit)).execute(assistant, { ids: [b.id, a.id] })).rejects.toThrow(PermissionDeniedError);
    await new ReorderReviews(deps(kit)).execute(showOnly, { ids: [b.id, a.id] });
    expect((await kit.reviews.listAll()).map((review) => review.id)).toEqual([b.id, a.id]);
  });

  it("deletes a hidden review with reviewsEdit, a visible one also needs reviewsShow", async () => {
    const kit = worksKit();
    const hidden = await seedReview(kit);
    const visible = await seedReview(kit, {}, { visible: true });
    await new DeleteReview(deps(kit)).execute(assistant, { id: hidden.id });
    await expect(new DeleteReview(deps(kit)).execute(assistant, { id: visible.id })).rejects.toThrow(PermissionDeniedError);
    expect(kit.refresh.calls).toBe(0);
    await new DeleteReview(deps(kit)).execute(shower, { id: visible.id });
    expect(kit.reviews.rows.size).toBe(0);
    expect(kit.refresh.calls).toBe(1);
  });
});
