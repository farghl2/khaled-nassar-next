import type { CrawlerBotGroup, CrawlerIpSource, CrawlerPolicyView } from "../../domain/crawler-visit";

export type AnalyticsLanguage = "ar" | "en";

/** article_view_daily (T-DATA-01): days are Kuwait days as YYYY-MM-DD, both ends included. */
export interface ArticleViewCounter {
  add(articleId: string, language: AnalyticsLanguage, day: string): Promise<void>;
  totals(articleIds: readonly string[], fromDay: string, toDay: string): Promise<Map<string, number>>;
  top(language: AnalyticsLanguage, fromDay: string, toDay: string, limit: number): Promise<{ articleId: string; views: number }[]>;
  /** Every counted view in the period, of one language or both. */
  total(language: AnalyticsLanguage | null, fromDay: string, toDay: string): Promise<number>;
  /** One article's views in the period, per language. */
  perLanguage(articleId: string, fromDay: string, toDay: string): Promise<{ language: AnalyticsLanguage; views: number }[]>;
}

/** Is the article published in this language? Asked before counting (the articles module answers). */
export interface PublishedArticles {
  isPublished(articleId: string, language: AnalyticsLanguage): Promise<boolean>;
}

export type CrawlerVisit = { bot: string; botGroup: CrawlerBotGroup; day: string; path: string; verified: boolean; refused: boolean };

/** crawler_visit_daily (A-STATS-17). */
export interface CrawlerVisits {
  add(visit: CrawlerVisit): Promise<void>;
  deleteBefore(day: string): Promise<number>;
}

export type CachedEntry = { payload: unknown; fetchedAt: Date };

/** report_cache (T-GA-03): Google answers and fetched lists, keyed, with when they were fetched. */
export interface ReportCache {
  get(key: string): Promise<CachedEntry | null>;
  put(key: string, report: string, payload: unknown, fetchedAt: Date): Promise<void>;
  /** Deletes entries fetched before the date, except those whose report is listed in `keep`. */
  deleteOlderThan(cutoff: Date, keep: readonly string[]): Promise<number>;
}

/** The address lists crawler companies publish (spec 11 §2.4), as CIDR ranges. */
export interface CrawlerIpRangeSource {
  fetch(source: CrawlerIpSource): Promise<string[]>;
}

/** The saved AI crawler policy (A-SET-03), read through the site-settings module. */
export interface AiCrawlerPolicySource {
  policy(): Promise<CrawlerPolicyView>;
}
