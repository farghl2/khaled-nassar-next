import type { BriefDate } from "./brief-date";
import type { BriefStatus, DailyBrief, Language } from "./daily-brief";

/** Where daily briefs and their items are stored (spec 06 §4.3). The Prisma version is in infrastructure/. */

export interface BriefListFilter {
  language?: Language;
  status?: BriefStatus;
  date?: BriefDate;
  page: number;
  pageSize: number;
}

export interface BriefRepository {
  findById(id: string): Promise<DailyBrief | null>;
  findByLanguageAndDate(language: Language, date: BriefDate): Promise<DailyBrief | null>;
  /** Newest day first, then Arabic before English. */
  list(filter: BriefListFilter): Promise<{ items: DailyBrief[]; total: number }>;
  /**
   * Scheduled briefs whose time has come, oldest first, locked for the caller's transaction
   * (FOR UPDATE SKIP LOCKED), so two runs at once never publish one twice. `ids` limits the search.
   */
  findDue(now: Date, options: { ids?: readonly string[]; limit: number }): Promise<DailyBrief[]>;
  /** Public at `now` (published, or scheduled and due): that day's brief, or with no day the newest one. */
  findPublic(language: Language, date: BriefDate | null, now: Date): Promise<DailyBrief | null>;
  /** Public briefs at `now`, newest day first. */
  listPublic(language: Language, now: Date, page: { page: number; pageSize: number }): Promise<{ items: DailyBrief[]; total: number }>;
  /** The earliest scheduled time after `now` in the language: when the public brief pages change next. */
  nextScheduledAt(language: Language, now: Date): Promise<Date | null>;
  /**
   * Saves the brief with its items (the item list is replaced). With `expectedVersion`, refuses with
   * BriefChanged when the stored brief moved on since it was loaded.
   */
  save(brief: DailyBrief, options?: { expectedVersion?: Date }): Promise<void>;
  /** Deletes the brief; its items go with it. */
  delete(id: string): Promise<void>;
}
