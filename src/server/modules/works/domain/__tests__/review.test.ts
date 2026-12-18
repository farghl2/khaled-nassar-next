import { describe, expect, it } from "vitest";
import { Review, type ReviewFields } from "../review";
import { ReviewNeedsPermissionError, WorksFieldError } from "../works-errors";

const now = new Date("2026-12-18T10:00:00Z");
const fields = (overrides: Partial<ReviewFields> = {}): ReviewFields => ({
  reviewerName: { ar: "منى الصالح" },
  reviewerRole: { ar: "روائية" },
  quote: { ar: "دقّق الكتاب بعين صحفي وأذن أديب." },
  hasPermission: false,
  ...overrides,
});
const make = (overrides: Partial<ReviewFields> = {}) => Review.create({ id: "r1", fields: fields(overrides), position: 0, actorId: "staff-1", now });

function fieldOf(run: () => unknown): Record<string, string[]> | undefined {
  try {
    run();
  } catch (error) {
    if (error instanceof WorksFieldError) return error.fieldErrors;
    throw error;
  }
  return undefined;
}

describe("Review (spec 10 §3.2)", () => {
  it("starts hidden, dated today in Kuwait", () => {
    expect(make().props).toMatchObject({ isVisible: false, isPinned: false, reviewDate: "2026-12-18", source: "manual", hasPermission: false, permissionRecordedBy: null });
  });

  it("records who gave permission and when", () => {
    expect(make({ hasPermission: true }).props).toMatchObject({ hasPermission: true, permissionRecordedBy: "staff-1", permissionRecordedAt: now });
  });

  it("needs a name and a quote in one language at least", () => {
    expect(fieldOf(() => make({ reviewerName: {} }))).toEqual({ reviewerName: ["required"] });
    expect(fieldOf(() => make({ quote: { ar: " " } }))).toEqual({ quote: ["required"] });
    expect(() => make({ reviewerName: { en: "Mona" }, quote: { en: "Careful and kind editing." } })).not.toThrow();
  });

  it("checks lengths at the edges", () => {
    expect(fieldOf(() => make({ quote: { ar: "ق".repeat(9) } }))).toEqual({ "quote.ar": ["too_short"] });
    expect(() => make({ quote: { ar: "ق".repeat(10) } })).not.toThrow();
    expect(() => make({ quote: { ar: "ق".repeat(280) } })).not.toThrow();
    expect(fieldOf(() => make({ quote: { ar: "ق".repeat(281) } }))).toEqual({ "quote.ar": ["too_long"] });
    expect(fieldOf(() => make({ reviewerName: { en: "n".repeat(101) } }))).toEqual({ "reviewerName.en": ["too_long"] });
    expect(fieldOf(() => make({ reviewerRole: { ar: "د".repeat(81) } }))).toEqual({ "reviewerRole.ar": ["too_long"] });
  });

  it("refuses a date in the future or not a date", () => {
    expect(make({ reviewDate: "2026-11-01" }).props.reviewDate).toBe("2026-11-01");
    expect(fieldOf(() => make({ reviewDate: "2026-12-19" }))).toEqual({ reviewDate: ["invalid"] });
    expect(fieldOf(() => make({ reviewDate: "yesterday" }))).toEqual({ reviewDate: ["invalid"] });
  });

  it("can't be shown without permission", () => {
    expect(() => make().show(now)).toThrow(ReviewNeedsPermissionError);
    const review = make({ hasPermission: true });
    review.show(now);
    expect(review.isVisible).toBe(true);
  });

  it("hides and unpins when permission is unticked", () => {
    const review = make({ hasPermission: true });
    review.show(now);
    review.pin(now);
    review.update(fields({ hasPermission: false }), "staff-2", now);
    expect(review.props).toMatchObject({ isVisible: false, isPinned: false, hasPermission: false, permissionRecordedBy: null, permissionRecordedAt: null });
  });

  it("pins only a visible review; hiding unpins", () => {
    const review = make({ hasPermission: true });
    expect(fieldOf(() => review.pin(now))).toEqual({ isPinned: ["needs_visible"] });
    review.show(now);
    review.pin(now);
    expect(review.props.isPinned).toBe(true);
    review.unpin(now);
    expect(review.props.isPinned).toBe(false);
    review.pin(now);
    review.hide(now);
    expect(review.props).toMatchObject({ isVisible: false, isPinned: false });
  });

  it("says whether the shown text changed", () => {
    const review = make({ hasPermission: true });
    expect(review.update(fields({ hasPermission: true, reviewDate: "2026-12-01" }), "staff-1", now)).toEqual({ shownTextChanged: false });
    expect(review.update(fields({ hasPermission: true, quote: { ar: "نص آخر أطول من عشرة" } }), "staff-1", now)).toEqual({ shownTextChanged: true });
    expect(review.update(fields({ hasPermission: true, quote: { ar: "نص آخر أطول من عشرة" }, reviewerRole: { ar: "ناشر" } }), "staff-1", now)).toEqual({ shownTextChanged: true });
    expect(review.update(fields({ hasPermission: true, quote: { ar: "نص آخر أطول من عشرة" }, reviewerRole: { ar: "ناشر" }, reviewerName: { ar: "اسم" } }), "staff-1", now)).toEqual({ shownTextChanged: true });
  });

  it("loses its book link when the work is deleted", () => {
    const review = make({ workId: "w1" });
    review.unlinkWork();
    expect(Review.restore(review.props).props.workId).toBeNull();
  });
});
