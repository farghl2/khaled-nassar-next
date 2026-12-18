import { REVIEW_LIMITS } from "@/shared/vocabulary/works";
import { bilingual, hasAny, type BilingualText } from "./bilingual-text";
import { isCalendarDay, kuwaitDay } from "./kuwait-day";
import { ReviewNeedsPermissionError, WorksFieldError } from "./works-errors";

/** What the dashboard form sends for a review (A-WORK-02). */
export type ReviewFields = {
  workId?: string | null;
  reviewerName: Partial<BilingualText>;
  reviewerRole?: Partial<BilingualText>;
  quote: Partial<BilingualText>;
  /** yyyy-mm-dd; today (Kuwait) when left out. */
  reviewDate?: string | null;
  hasPermission: boolean;
};

export type ReviewProps = {
  id: string;
  workId: string | null;
  reviewerName: BilingualText;
  reviewerRole: BilingualText;
  quote: BilingualText;
  reviewDate: string;
  hasPermission: boolean;
  permissionRecordedAt: Date | null;
  permissionRecordedBy: string | null;
  isVisible: boolean;
  isPinned: boolean;
  position: number;
  source: "manual" | "link";
  createdBy: string | null;
  createdAt: Date;
  updatedAt: Date;
};

function checkedText(fields: ReviewFields, now: Date) {
  const reviewerName = bilingual(fields.reviewerName);
  if (!hasAny(reviewerName)) throw new WorksFieldError("reviewerName", "required");
  const reviewerRole = bilingual(fields.reviewerRole);
  const quote = bilingual(fields.quote);
  if (!hasAny(quote)) throw new WorksFieldError("quote", "required");
  for (const language of ["ar", "en"] as const) {
    if (reviewerName[language].length > REVIEW_LIMITS.name) throw new WorksFieldError(`reviewerName.${language}`, "too_long");
    if (reviewerRole[language].length > REVIEW_LIMITS.role) throw new WorksFieldError(`reviewerRole.${language}`, "too_long");
    const text = quote[language];
    if (text !== "" && text.length < REVIEW_LIMITS.quoteMin) throw new WorksFieldError(`quote.${language}`, "too_short");
    if (text.length > REVIEW_LIMITS.quote) throw new WorksFieldError(`quote.${language}`, "too_long");
  }
  const today = kuwaitDay(now);
  const reviewDate = (fields.reviewDate ?? "").trim() || today;
  if (!isCalendarDay(reviewDate) || reviewDate > today) throw new WorksFieldError("reviewDate", "invalid");
  return { workId: fields.workId ?? null, reviewerName, reviewerRole, quote, reviewDate };
}

const sameText = (a: BilingualText, b: BilingualText) => a.ar === b.ar && a.en === b.en;

/**
 * What an author or publisher said (R-WORK-02, A-WORK-02, spec 10 §3.2). Never visible without recorded
 * permission; at most one pinned (the repository unpins the others); a pinned review is visible.
 */
export class Review {
  private constructor(public props: ReviewProps) {}

  static create(input: { id: string; fields: ReviewFields; position: number; actorId: string; now: Date }): Review {
    const review = new Review({
      id: input.id,
      ...checkedText(input.fields, input.now),
      hasPermission: false,
      permissionRecordedAt: null,
      permissionRecordedBy: null,
      isVisible: false,
      isPinned: false,
      position: input.position,
      source: "manual",
      createdBy: input.actorId,
      createdAt: input.now,
      updatedAt: input.now,
    });
    review.recordPermission(input.fields.hasPermission, input.actorId, input.now);
    return review;
  }

  static restore(props: ReviewProps): Review {
    return new Review({ ...props });
  }

  get id(): string {
    return this.props.id;
  }

  get isVisible(): boolean {
    return this.props.isVisible;
  }

  /** Saves the form; returns whether what the site shows (name, role, quote) changed. */
  update(fields: ReviewFields, actorId: string, now: Date): { shownTextChanged: boolean } {
    const next = checkedText(fields, now);
    const shownTextChanged = !sameText(next.reviewerName, this.props.reviewerName) || !sameText(next.reviewerRole, this.props.reviewerRole) || !sameText(next.quote, this.props.quote);
    this.props = { ...this.props, ...next, updatedAt: now };
    this.recordPermission(fields.hasPermission, actorId, now);
    return { shownTextChanged };
  }

  /** Ticking records who and when; unticking clears it and hides the review. */
  private recordPermission(given: boolean, actorId: string, now: Date): void {
    if (given === this.props.hasPermission) return;
    this.props.hasPermission = given;
    this.props.permissionRecordedAt = given ? now : null;
    this.props.permissionRecordedBy = given ? actorId : null;
    if (!given) this.hide(now);
  }

  show(now: Date): void {
    if (!this.props.hasPermission) throw new ReviewNeedsPermissionError();
    this.props.isVisible = true;
    this.props.updatedAt = now;
  }

  /** Hiding also unpins. */
  hide(now: Date): void {
    this.props.isVisible = false;
    this.props.isPinned = false;
    this.props.updatedAt = now;
  }

  pin(now: Date): void {
    if (!this.props.isVisible) throw new WorksFieldError("isPinned", "needs_visible");
    this.props.isPinned = true;
    this.props.updatedAt = now;
  }

  unpin(now: Date): void {
    this.props.isPinned = false;
    this.props.updatedAt = now;
  }

  /** Deleting a work leaves its reviews without a book link. */
  unlinkWork(): void {
    this.props.workId = null;
  }
}
