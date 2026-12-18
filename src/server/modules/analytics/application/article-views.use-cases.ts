import type { ClockPort } from "@/server/platform/clock/clock.port";
import { isKnownBot } from "@/server/platform/http/bot-detection";
import { daysBefore, kuwaitDay } from "../domain/kuwait-day";
import type { AnalyticsLanguage, ArticleViewCounter, PublishedArticles } from "./ports/analytics-ports";

/** "Last 7 days" ends today (Kuwait) and starts six days before. */
const LAST_SEVEN_DAYS = 6;

/**
 * One article view from the page's beacon (T-DATA-01, spec 11 §2.3). Not counted: bots, staff browsers
 * (they send the session cookie) and ids that aren't a published article in that language. Nothing about
 * the reader is kept.
 */
export class RecordArticleView {
  constructor(
    private readonly counter: ArticleViewCounter,
    private readonly published: PublishedArticles,
    private readonly clock: ClockPort,
  ) {}

  async execute(input: { articleId: string; language: AnalyticsLanguage; userAgent: string | null; hasStaffCookie: boolean }): Promise<"counted" | "skipped"> {
    if (input.hasStaffCookie || isKnownBot(input.userAgent)) return "skipped";
    if (!(await this.published.isPublished(input.articleId, input.language))) return "skipped";
    await this.counter.add(input.articleId, input.language, kuwaitDay(this.clock.now()));
    return "counted";
  }
}

/** The articles list's "Views 7 days" (spec 03 `ArticleViews` port): platform views, both languages. */
export class ArticleViewsFromCounter {
  constructor(
    private readonly counter: ArticleViewCounter,
    private readonly clock: ClockPort,
  ) {}

  async lastSevenDays(articleIds: readonly string[]): Promise<Map<string, number>> {
    if (articleIds.length === 0) return new Map();
    const today = kuwaitDay(this.clock.now());
    return this.counter.totals(articleIds, daysBefore(today, LAST_SEVEN_DAYS), today);
  }
}

/** "Most read" on the home page (T-DATA-01): the most-viewed articles in the last 7 days, in one language. */
export class ListMostRead {
  constructor(
    private readonly counter: ArticleViewCounter,
    private readonly clock: ClockPort,
  ) {}

  async execute(input: { language: AnalyticsLanguage; limit?: number }): Promise<string[]> {
    const today = kuwaitDay(this.clock.now());
    const rows = await this.counter.top(input.language, daysBefore(today, LAST_SEVEN_DAYS), today, input.limit ?? 5);
    return rows.map((row) => row.articleId);
  }
}
