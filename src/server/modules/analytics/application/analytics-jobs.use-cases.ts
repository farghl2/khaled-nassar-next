import type { ClockPort } from "@/server/platform/clock/clock.port";
import { CRAWLER_IP_SOURCES } from "../domain/crawler-visit";
import { daysBefore, kuwaitDay } from "../domain/kuwait-day";
import { CRAWLER_RANGES_REPORT, crawlerRangesKey } from "./crawler-access.use-cases";
import type { CrawlerIpRangeSource, CrawlerVisits, ReportCache } from "./ports/analytics-ports";

const DAY_MS = 24 * 60 * 60 * 1000;
/** Crawler visits are kept 13 months (spec 11 §6). */
const CRAWLER_VISIT_DAYS = 396;
/** Cached Google answers are kept 30 days. */
const REPORT_CACHE_DAYS = 30;

/**
 * Nightly (spec 11 §7): fetches each company's crawler address list. A company that fails keeps its old
 * list, so one bad night never turns every visit "unverified".
 */
export class RefreshCrawlerIpRanges {
  constructor(
    private readonly source: CrawlerIpRangeSource,
    private readonly cache: ReportCache,
    private readonly clock: ClockPort,
  ) {}

  async execute(): Promise<{ refreshed: number; failed: number }> {
    const results = await Promise.allSettled(
      CRAWLER_IP_SOURCES.map(async (source) => {
        const ranges = await this.source.fetch(source);
        if (ranges.length === 0) throw new Error(`No ranges for ${source}`);
        await this.cache.put(crawlerRangesKey(source), CRAWLER_RANGES_REPORT, ranges, this.clock.now());
      }),
    );
    const failed = results.filter((result) => result.status === "rejected");
    for (const failure of failed) console.warn("Crawler address list not refreshed", { reason: String((failure as PromiseRejectedResult).reason) });
    return { refreshed: results.length - failed.length, failed: failed.length };
  }
}

/** Nightly (spec 11 §7): old cached answers (not the address lists) and crawler visits over 13 months. */
export class PurgeAnalyticsData {
  constructor(
    private readonly cache: ReportCache,
    private readonly visits: CrawlerVisits,
    private readonly clock: ClockPort,
  ) {}

  async execute(): Promise<{ reportCache: number; crawlerVisits: number }> {
    const now = this.clock.now();
    const reportCache = await this.cache.deleteOlderThan(new Date(now.getTime() - REPORT_CACHE_DAYS * DAY_MS), [CRAWLER_RANGES_REPORT]);
    const crawlerVisits = await this.visits.deleteBefore(daysBefore(kuwaitDay(now), CRAWLER_VISIT_DAYS));
    return { reportCache, crawlerVisits };
  }
}
