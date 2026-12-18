import type { ClockPort } from "@/server/platform/clock/clock.port";
import { countedPath, ipSourceOf, isRefused, matchCrawler, type CrawlerMatch } from "../domain/crawler-visit";
import { inAnyRange } from "../domain/ip-ranges";
import { kuwaitDay } from "../domain/kuwait-day";
import type { AiCrawlerPolicySource, CrawlerVisits, ReportCache } from "./ports/analytics-ports";

export type CrawlerDecision = CrawlerMatch & { refused: boolean };

/** The report_cache key of one company's address list (kept until the next successful refresh). */
export const crawlerRangesKey = (source: string) => `crawler-ip-ranges:${source}`;
export const CRAWLER_RANGES_REPORT = "crawler-ip-ranges";

/**
 * Is this request an AI crawler, and does the policy refuse it (F-S08, spec 11 §2.4)? Readers, Googlebot
 * and unknown bots answer null: they are never refused here.
 */
export class DecideCrawlerAccess {
  constructor(private readonly policy: AiCrawlerPolicySource) {}

  async execute(userAgent: string | null): Promise<CrawlerDecision | null> {
    if (!userAgent) return null;
    const policy = await this.policy.policy();
    const match = matchCrawler(userAgent, policy.extraRules);
    return match ? { ...match, refused: isRefused(match, policy) } : null;
  }
}

/**
 * Counts one crawler visit after the response (A-STATS-17): verified when the IP is in the list its company
 * publishes (refreshed nightly); a bot without a list, or a missing IP, is unverified.
 */
export class RecordCrawlerVisit {
  constructor(
    private readonly visits: CrawlerVisits,
    private readonly cache: ReportCache,
    private readonly clock: ClockPort,
  ) {}

  async execute(input: { decision: CrawlerDecision; ip: string | null; path: string }): Promise<void> {
    const { decision } = input;
    await this.visits.add({
      bot: decision.bot,
      botGroup: decision.group,
      day: kuwaitDay(this.clock.now()),
      path: countedPath(input.path),
      verified: await this.verified(decision.bot, input.ip),
      refused: decision.refused,
    });
  }

  private async verified(bot: string, ip: string | null): Promise<boolean> {
    const source = ipSourceOf(bot);
    if (!source || !ip) return false;
    const entry = await this.cache.get(crawlerRangesKey(source));
    const ranges = Array.isArray(entry?.payload) ? entry.payload.filter((range): range is string => typeof range === "string") : [];
    return inAnyRange(ip, ranges);
  }
}
