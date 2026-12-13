import { BreakingDurationInvalidError, BreakingNotActiveError, BreakingTargetInvalidError } from "./breaking-errors";
import type { Language } from "./home-pin";

const HOUR_MS = 60 * 60 * 1000;

/** The duration chips (spec 06 §3.2, §8.1). */
export const BREAKING_DURATION_HOURS = [1, 3, 6, 12, 24] as const;
export type BreakingDurationHours = (typeof BREAKING_DURATION_HOURS)[number];
/** A banner started by publishing a breaking article lasts this long (R-LIVE-01). */
export const DEFAULT_BREAKING_HOURS: BreakingDurationHours = 6;
/** No banner stays on longer than this after it started. */
export const MAX_BREAKING_MS = 72 * HOUR_MS;

/** How long to show a banner: one of the chips, an exact end, or neither (the 6-hour default). */
export type BreakingLength = { durationHours?: number; endsAt?: Date };

export type BreakingAlertProps = {
  id: string;
  language: Language;
  /** At least one of the two targets is set (spec 06 §2.6). */
  articleId: string | null;
  liveCoverageId: string | null;
  startsAt: Date;
  endsAt: Date;
  /** null for a banner the system started (a scheduled breaking article). */
  createdBy: string | null;
};

/**
 * The red line at the top of every page in one language (A-LIVE-01, R-LIVE-01, spec 06 §3.2).
 * Nothing switches a banner off when it ends: it is active while `startsAt <= now < endsAt` (ADR 016).
 * Two banners in one language never overlap; the database enforces it too (EXCLUDE constraint).
 */
export class BreakingAlert {
  constructor(readonly props: BreakingAlertProps) {}

  get id(): string {
    return this.props.id;
  }

  /** A banner from `now`, for a chip, an exact end, or 6 hours by default. */
  static start(input: { id: string; language: Language; articleId: string | null; liveCoverageId: string | null; length: BreakingLength; createdBy: string | null; now: Date }): BreakingAlert {
    if (!input.articleId && !input.liveCoverageId) throw new BreakingTargetInvalidError();
    const endsAt = endFor(input.length, input.now, input.now);
    return new BreakingAlert({
      id: input.id,
      language: input.language,
      articleId: input.articleId,
      liveCoverageId: input.liveCoverageId,
      startsAt: input.now,
      endsAt,
      createdBy: input.createdBy,
    });
  }

  isActiveAt(now: Date): boolean {
    return this.props.startsAt.getTime() <= now.getTime() && now.getTime() < this.props.endsAt.getTime();
  }

  /** "Hide now": ends at `now`. Only an active banner can be hidden. */
  hide(now: Date): void {
    this.assertActive(now);
    this.props.endsAt = now;
  }

  /**
   * Ends this banner where a new one starts (`replaceBy` in spec 06 §3.2): the ranges are `[start, end)`, so
   * they don't overlap. Ends it at `now`, the instant the new banner starts.
   */
  endForReplacement(now: Date): void {
    this.hide(now);
  }

  /** A new end: a chip counts from now; an exact end must be after now and within 72 hours of the start. */
  changeLength(length: BreakingLength, now: Date): void {
    this.assertActive(now);
    this.props.endsAt = endFor(length, this.props.startsAt, now);
  }

  /** Point the banner at a live coverage, or back to the article alone (`null`). It must keep a target. */
  pointTo(liveCoverageId: string | null, now: Date): void {
    this.assertActive(now);
    if (!liveCoverageId && !this.props.articleId) throw new BreakingTargetInvalidError("liveCoverageId");
    this.props.liveCoverageId = liveCoverageId;
  }

  private assertActive(now: Date): void {
    if (!this.isActiveAt(now)) throw new BreakingNotActiveError();
  }
}

/**
 * The end of a banner that started at `startsAt`, decided at `now`. A chip counts from now (the banner
 * screen's "show for 3 more hours"); an exact end must be after now. Either way, at most 72 hours after the start.
 */
function endFor(length: BreakingLength, startsAt: Date, now: Date): Date {
  let endsAt: Date;
  if (length.endsAt) endsAt = length.endsAt;
  else {
    const hours = length.durationHours ?? DEFAULT_BREAKING_HOURS;
    if (!(BREAKING_DURATION_HOURS as readonly number[]).includes(hours)) throw new BreakingDurationInvalidError();
    endsAt = new Date(now.getTime() + hours * HOUR_MS);
  }
  if (endsAt.getTime() <= now.getTime() || endsAt.getTime() - startsAt.getTime() > MAX_BREAKING_MS) throw new BreakingDurationInvalidError();
  return endsAt;
}
