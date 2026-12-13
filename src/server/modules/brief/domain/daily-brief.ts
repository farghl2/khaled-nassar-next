import { kuwaitDay, kuwaitHour, type BriefDate } from "./brief-date";
import { BriefItemCountError, BriefPublishedCantDeleteError, BriefScheduleInvalidError, BriefWrongStateError } from "./brief-errors";
import { BriefItem, MAX_POSITION, type BriefItemInput } from "./brief-item";

export type Language = "ar" | "en";
export const LANGUAGES: readonly Language[] = ["ar", "en"];

export type BriefStatus = "draft" | "scheduled" | "published";

/** A brief needs 3 to 5 items to be scheduled or published (spec 06 §3.1). */
export const MIN_PUBLIC_ITEMS = 3;
export const MAX_ITEMS = MAX_POSITION;
/** The evening before, a brief may be scheduled from this Kuwait hour (spec 06 §3.1). */
const EVENING_BEFORE_FROM_HOUR = 18;
/** A scheduled brief not yet marked published this long after its time shows as late (spec 06 §2.7). */
export const LATE_AFTER_MS = 5 * 60 * 1000;

export interface DailyBriefProps {
  id: string;
  language: Language;
  briefDate: BriefDate;
  status: BriefStatus;
  items: BriefItem[];
  scheduledAt: Date | null;
  publishedAt: Date | null;
  audioMediaId: string | null;
  createdBy: string;
  createdAt: Date;
  /** Moves with every change; the dashboard sends it back as the edit version. */
  updatedAt: Date;
}

/** An item as the journalist sends it, in display order; the position comes from the order. */
export type BriefItemText = Omit<BriefItemInput, "position">;

/**
 * The daily brief (A-BRIEF-01, spec 06 §3.1): one per language and Kuwait day.
 * draft → scheduled → published, or draft → published; published → draft when unpublished.
 */
export class DailyBrief {
  constructor(public props: DailyBriefProps) {}

  static create(input: { id: string; language: Language; briefDate: BriefDate; createdBy: string; now: Date }): DailyBrief {
    return new DailyBrief({
      id: input.id,
      language: input.language,
      briefDate: input.briefDate,
      status: "draft",
      items: [],
      scheduledAt: null,
      publishedAt: null,
      audioMediaId: null,
      createdBy: input.createdBy,
      createdAt: input.now,
      updatedAt: input.now,
    });
  }

  get id(): string {
    return this.props.id;
  }

  /** The edit version the dashboard holds (spec 06 §3.1). */
  get version(): string {
    return this.props.updatedAt.toISOString();
  }

  /** Readers see it: published, or scheduled and its time has come (spec 06 §2.7 A). */
  isPublicAt(now: Date): boolean {
    if (this.props.status === "published") return true;
    return this.props.status === "scheduled" && this.props.scheduledAt !== null && this.props.scheduledAt <= now;
  }

  /** The status readers experience: a due scheduled brief is already published for them. */
  effectiveStatus(now: Date): BriefStatus {
    return this.isPublicAt(now) ? "published" : this.props.status;
  }

  /** Still marked scheduled more than 5 minutes after its time: the job hasn't run (spec 06 §2.7). */
  isLateAt(now: Date): boolean {
    return this.props.status === "scheduled" && this.props.scheduledAt !== null && now.getTime() - this.props.scheduledAt.getTime() > LATE_AFTER_MS;
  }

  /** Replaces the item list in the order given. A scheduled or published brief keeps 3 to 5 items. */
  replaceItems(items: readonly BriefItemText[], now: Date): void {
    if (items.length > MAX_ITEMS) throw new BriefItemCountError(`A brief has at most ${MAX_ITEMS} items`);
    const next = items.map((item, index) => BriefItem.create({ ...item, position: index + 1 }));
    if (this.props.status !== "draft") assertPublicCount(next.length);
    this.props = { ...this.props, items: next, updatedAt: now };
  }

  setAudio(mediaId: string | null, now: Date): void {
    this.props = { ...this.props, audioMediaId: mediaId, updatedAt: now };
  }

  /** Draft or scheduled → scheduled at `at` (spec 06 §3.1 schedule rule). */
  schedule(at: Date, now: Date): void {
    if (this.props.status === "published") throw new BriefWrongStateError("schedule", this.props.status);
    assertPublicCount(this.props.items.length);
    if (!this.isValidScheduleTime(at, now)) throw new BriefScheduleInvalidError();
    this.props = { ...this.props, status: "scheduled", scheduledAt: at, updatedAt: now };
  }

  /** Scheduled and not yet due → draft. */
  cancelSchedule(now: Date): void {
    if (this.props.status !== "scheduled" || this.isPublicAt(now)) throw new BriefWrongStateError("cancel the schedule of", this.effectiveStatus(now));
    this.props = { ...this.props, status: "draft", scheduledAt: null, updatedAt: now };
  }

  /** "Publish now": draft or scheduled → published. */
  publish(now: Date): void {
    if (this.props.status === "published") throw new BriefWrongStateError("publish", this.props.status);
    assertPublicCount(this.props.items.length);
    this.props = { ...this.props, status: "published", publishedAt: now, updatedAt: now };
  }

  /** Marks a due scheduled brief published at its scheduled time. Safe to run twice: false when nothing changed. */
  publishDue(now: Date): boolean {
    if (this.props.status !== "scheduled" || !this.isPublicAt(now)) return false;
    this.props = { ...this.props, status: "published", publishedAt: this.props.scheduledAt, updatedAt: now };
    return true;
  }

  unpublish(now: Date): void {
    if (this.props.status !== "published") throw new BriefWrongStateError("unpublish", this.props.status);
    this.props = { ...this.props, status: "draft", publishedAt: null, scheduledAt: null, updatedAt: now };
  }

  /** A brief that readers have seen can't be deleted (the audit log points to it), a due scheduled one included. */
  assertDeletable(now: Date): void {
    if (this.isPublicAt(now)) throw new BriefPublishedCantDeleteError();
  }

  private isValidScheduleTime(at: Date, now: Date): boolean {
    if (at <= now) return false;
    const day = kuwaitDay(at);
    if (day === this.props.briefDate.value) return true;
    return day === this.props.briefDate.addDays(-1).value && kuwaitHour(at) >= EVENING_BEFORE_FROM_HOUR;
  }
}

function assertPublicCount(count: number): void {
  if (count < MIN_PUBLIC_ITEMS || count > MAX_ITEMS) {
    throw new BriefItemCountError(`Add ${MIN_PUBLIC_ITEMS} to ${MAX_ITEMS} items before scheduling or publishing`);
  }
}
