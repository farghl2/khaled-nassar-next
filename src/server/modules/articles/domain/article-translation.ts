import {
  ArticleEditConflictError,
  ArticleOpenedElsewhereError,
  ArticleStatusConflictError,
  ReasonRequiredError,
  ScheduleTimeInvalidError,
} from "./article-errors";
import { applyPatch, countWords, optionalText, readingMinutes, LIMITS, type Language, type WorkingCopy, type WorkingCopyPatch } from "./working-copy";

export type TranslationStatus = "draft" | "ready_for_review" | "rejected" | "scheduled" | "published" | "unpublished";

export type EditLock = { userId: string; userName: string; token: string; until: Date };

export type TranslationProps = {
  id: string;
  language: Language;
  status: TranslationStatus;
  copy: WorkingCopy;
  cardLine: string | null;
  workingVersion: number;
  hasUnpublishedChanges: boolean;
  publishedRevisionId: string | null;
  scheduledRevisionId: string | null;
  scheduledAt: Date | null;
  firstPublishedAt: Date | null;
  visibleUpdatedAt: Date | null;
  unpublishedAt: Date | null;
  submittedBy: string | null;
  reviewedBy: string | null;
  rejectionReason: string | null;
  originalChangedAt: Date | null;
  lock: EditLock | null;
  refreshFailedAt: Date | null;
  wordCount: number;
  readingMinutes: number;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
};

export const LOCK_MS = 2 * 60 * 1000;
const MIN_SCHEDULE_MS = 2 * 60 * 1000;
const MAX_SCHEDULE_MS = 366 * 24 * 60 * 60 * 1000;

/** The change kinds of a published edit (A-ART-05). */
export type ChangeKind = "minor" | "update" | "correction";

/**
 * One language version of an article (spec 03 §3.1–3.4): its working copy and its status.
 * Every transition is a method that refuses the states it doesn't start from.
 */
export class ArticleTranslation {
  constructor(public props: TranslationProps) {}

  static createDraft(input: { id: string; language: Language; createdBy: string; copy: WorkingCopy; now: Date }): ArticleTranslation {
    const words = countWords(input.copy);
    return new ArticleTranslation({
      id: input.id,
      language: input.language,
      status: "draft",
      copy: input.copy,
      cardLine: null,
      workingVersion: 0,
      hasUnpublishedChanges: false,
      publishedRevisionId: null,
      scheduledRevisionId: null,
      scheduledAt: null,
      firstPublishedAt: null,
      visibleUpdatedAt: null,
      unpublishedAt: null,
      submittedBy: null,
      reviewedBy: null,
      rejectionReason: null,
      originalChangedAt: null,
      lock: null,
      refreshFailedAt: null,
      wordCount: words,
      readingMinutes: readingMinutes(words, input.language),
      createdBy: input.createdBy,
      createdAt: input.now,
      updatedAt: input.now,
    });
  }

  get status(): TranslationStatus {
    return this.props.status;
  }

  get isPublished(): boolean {
    return this.props.status === "published";
  }

  /** Was it ever seen by readers (published now, or before an unpublish)? */
  get wasEverPublished(): boolean {
    return this.props.firstPublishedAt !== null;
  }

  private require(action: string, allowed: readonly TranslationStatus[]): void {
    if (!allowed.includes(this.props.status)) throw new ArticleStatusConflictError(action, this.props.status);
  }

  private touch(now: Date): void {
    this.props.updatedAt = now;
  }

  /* ---------- Editing ---------- */

  /** Takes or renews the edit lock for one tab; another live holder → ArticleOpenedElsewhere. */
  holdLock(holder: { userId: string; userName: string; token: string }, now: Date): void {
    const current = this.props.lock;
    if (current && current.token !== holder.token && current.until > now) {
      throw new ArticleOpenedElsewhereError(current.userName, Math.ceil((current.until.getTime() - now.getTime()) / 1000));
    }
    this.props.lock = { ...holder, until: new Date(now.getTime() + LOCK_MS) };
  }

  releaseLock(token: string): void {
    if (this.props.lock?.token === token) this.props.lock = null;
  }

  /** Autosave (spec 03 §3.3): the working copy only; a stale base version → conflict. */
  saveCopy(input: { patch: WorkingCopyPatch; baseVersion: number; lockToken: string; user: { id: string; name: string }; now: Date }): void {
    if (input.baseVersion !== this.props.workingVersion) throw new ArticleEditConflictError(this.props.workingVersion);
    this.holdLock({ userId: input.user.id, userName: input.user.name, token: input.lockToken }, input.now);
    this.props.copy = applyPatch(this.props.copy, input.patch);
    this.props.wordCount = countWords(this.props.copy);
    this.props.readingMinutes = readingMinutes(this.props.wordCount, this.props.language);
    this.props.workingVersion += 1;
    if (this.wasEverPublished) this.props.hasUnpublishedChanges = true;
    this.touch(input.now);
  }

  /** Replaces the copy from a restored version (§3.3); readers still see the published one. */
  restoreCopy(copy: WorkingCopy, now: Date): void {
    this.props.copy = copy;
    this.props.wordCount = countWords(copy);
    this.props.readingMinutes = readingMinutes(this.props.wordCount, this.props.language);
    this.props.workingVersion += 1;
    if (this.wasEverPublished) this.props.hasUnpublishedChanges = true;
    this.touch(now);
  }

  setCardLine(line: string | null, now: Date): void {
    this.props.cardLine = optionalText(line, LIMITS.cardLine, "line");
    this.touch(now);
  }

  /* ---------- Review (A-USER-02) ---------- */

  submit(userId: string, now: Date): void {
    this.require("submit", ["draft", "rejected"]);
    this.props.status = "ready_for_review";
    this.props.submittedBy = userId;
    this.props.rejectionReason = null;
    this.touch(now);
  }

  withdraw(now: Date): void {
    this.require("withdraw", ["ready_for_review"]);
    this.props.status = "draft";
    this.touch(now);
  }

  reject(reason: string, reviewerId: string, now: Date): void {
    this.require("reject", ["ready_for_review"]);
    const trimmed = reason.trim();
    if (!trimmed || trimmed.length > 500) throw new ReasonRequiredError();
    this.props.status = "rejected";
    this.props.rejectionReason = trimmed;
    this.props.reviewedBy = reviewerId;
    this.touch(now);
  }

  /* ---------- Publishing ---------- */

  /** First publish, or approval of a reviewed or rejected version. */
  publish(input: { revisionId: string; publisherId: string; now: Date }): void {
    this.require("publish", ["draft", "ready_for_review", "rejected"]);
    if (this.props.status !== "draft") this.props.reviewedBy = input.publisherId;
    this.goLive(input.revisionId, input.now);
  }

  schedule(input: { revisionId: string; publishAt: Date; publisherId: string; now: Date }): void {
    this.require("schedule", ["draft", "ready_for_review", "rejected"]);
    const delta = input.publishAt.getTime() - input.now.getTime();
    if (delta < MIN_SCHEDULE_MS || delta > MAX_SCHEDULE_MS) throw new ScheduleTimeInvalidError();
    if (this.props.status !== "draft") this.props.reviewedBy = input.publisherId;
    this.props.status = "scheduled";
    this.props.scheduledRevisionId = input.revisionId;
    this.props.scheduledAt = input.publishAt;
    this.touch(input.now);
  }

  cancelSchedule(now: Date): void {
    this.require("cancel the schedule of", ["scheduled"]);
    this.props.status = "draft";
    this.props.scheduledRevisionId = null;
    this.props.scheduledAt = null;
    this.touch(now);
  }

  /** The job publishes the revision frozen at scheduling, not later edits (§3.3). */
  publishScheduled(now: Date): string {
    this.require("publish", ["scheduled"]);
    const revisionId = this.props.scheduledRevisionId as string;
    this.props.scheduledRevisionId = null;
    this.props.scheduledAt = null;
    this.goLive(revisionId, now);
    return revisionId;
  }

  publishChanges(input: { revisionId: string; kind: ChangeKind; now: Date }): void {
    this.require("publish changes to", ["published"]);
    this.props.publishedRevisionId = input.revisionId;
    this.props.hasUnpublishedChanges = false;
    if (input.kind !== "minor") {
      this.props.visibleUpdatedAt = input.now;
      this.props.originalChangedAt = null;
    }
    this.touch(input.now);
  }

  unpublish(now: Date): void {
    this.require("unpublish", ["published"]);
    this.props.status = "unpublished";
    this.props.unpublishedAt = now;
    this.touch(now);
  }

  republish(input: { revisionId: string; now: Date }): void {
    this.require("republish", ["unpublished"]);
    this.props.visibleUpdatedAt = input.now;
    this.goLive(input.revisionId, input.now);
  }

  backToDraft(now: Date): void {
    this.require("move back to draft", ["unpublished"]);
    this.props.status = "draft";
    this.touch(now);
  }

  /** Archive (§3.2): live → unpublished, scheduled → draft. */
  takeOffline(now: Date): void {
    if (this.props.status === "published") this.unpublish(now);
    else if (this.props.status === "scheduled") this.cancelSchedule(now);
  }

  /** The original changed after this version was published (§3.4). */
  flagDrift(now: Date): void {
    if (this.wasEverPublished) this.props.originalChangedAt = now;
  }

  markUpToDate(now: Date): void {
    this.props.originalChangedAt = null;
    this.touch(now);
  }

  private goLive(revisionId: string, now: Date): void {
    this.props.status = "published";
    this.props.publishedRevisionId = revisionId;
    this.props.firstPublishedAt ??= now;
    this.props.unpublishedAt = null;
    this.props.hasUnpublishedChanges = false;
    this.props.rejectionReason = null;
    this.touch(now);
  }
}
