import type { ClockPort } from "@/server/platform/clock/clock.port";
import { isKnownBot } from "@/server/platform/http/bot-detection";
import type { IdGenerator } from "@/server/platform/ids/id-generator.port";
import type { SearchLanguage } from "../domain/search-document";
import type { SearchQueryLog } from "./ports/search-ports";

const RETENTION_DAYS = 396;
const MINUTE_MS = 60_000;

/**
 * Records one reader search (A-STATS-11, spec 09 §4): the normalised term, language and result count,
 * to the minute. Bots and staff browsers (they send the session cookie) aren't recorded.
 */
export class RecordSearch {
  constructor(
    private readonly log: SearchQueryLog,
    private readonly ids: IdGenerator,
    private readonly clock: ClockPort,
  ) {}

  async execute(input: { term: string; language: SearchLanguage; resultsCount: number; userAgent: string | null; hasStaffCookie: boolean }): Promise<"recorded" | "skipped"> {
    if (input.hasStaffCookie || isKnownBot(input.userAgent)) return "skipped";
    const now = this.clock.now().getTime();
    await this.log.record({ id: this.ids.newId(), term: input.term, language: input.language, resultsCount: input.resultsCount, searchedAt: new Date(now - (now % MINUTE_MS)) });
    return "recorded";
  }
}

/** Part of the nightly `purge-reader-data` job: search terms older than 13 months (ERD Area 10). */
export class PurgeOldSearchQueries {
  constructor(
    private readonly log: SearchQueryLog,
    private readonly clock: ClockPort,
  ) {}

  async execute(): Promise<{ searchQueries: number }> {
    const cutoff = new Date(this.clock.now().getTime() - RETENTION_DAYS * 24 * 60 * 60 * 1000);
    return { searchQueries: await this.log.deleteBefore(cutoff) };
  }
}
