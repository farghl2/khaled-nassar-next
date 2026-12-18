import type { GoogleApiCode, GoogleCredentials } from "@/server/platform/google/google-client";
import type { FollowerPlatform, ReportSourceKind, ReportSourceStatus } from "@/shared/vocabulary/analytics";
import type { CrawlerBotGroup } from "../../domain/crawler-visit";
import type { Period } from "../../domain/report-request";
import type { AnalyticsLanguage } from "./analytics-ports";

export type GoogleFailure = Exclude<GoogleApiCode, "ok">;

/** A string filter; exact unless said otherwise. */
export type Ga4Filter = { field: string; value: string; match?: "exact" | "beginsWith" | "contains" };

/** One GA4 Data API report (spec 11 §4); filters are joined with AND. */
export type Ga4Request = {
  dimensions: string[];
  metrics: string[];
  period: Period;
  filters?: Ga4Filter[];
  /** One more filter: the field is one of these values. */
  inList?: { field: string; values: string[] };
  orderBy?: { metric: string } | { dimension: string };
  ascending?: boolean;
  limit?: number;
};

export type Ga4Row = { dimensions: string[]; metrics: number[] };
export type GoogleResult<T> = { ok: true; value: T } | { ok: false; code: GoogleFailure };

export type Ga4RealtimeRequest = { dimensions: string[]; metrics: string[]; minutesAgo?: { start: number; end: number }; limit?: number };

export interface Ga4Reports {
  /** Runs the requests in batches of five; one failing batch fails the whole read. */
  run(credentials: GoogleCredentials, propertyId: string, requests: readonly Ga4Request[]): Promise<GoogleResult<Ga4Row[][]>>;
  realtime(credentials: GoogleCredentials, propertyId: string, request: Ga4RealtimeRequest): Promise<GoogleResult<Ga4Row[]>>;
}

export type SearchConsoleRow = { keys: string[]; clicks: number; impressions: number; ctr: number; position: number };

export interface SearchConsoleReports {
  query(credentials: GoogleCredentials, site: string, request: { period: Period; dimensions: ("query" | "page")[]; rowLimit: number }): Promise<GoogleResult<SearchConsoleRow[]>>;
}

export type GoogleIds = { credentials: GoogleCredentials; propertyId: string; searchConsoleSite: string };

/** The opened key and ids (site-settings `GetGoogleCredentials`), and "last synced" for the system status. */
export interface GoogleAccess {
  credentials(): Promise<GoogleIds | null>;
  recordSync(at: Date): Promise<void>;
}

export type ReportSource = { kind: ReportSourceKind; status: ReportSourceStatus; asOf: string | null; missingDimensions?: string[] };
export type ReportResult<T> = { data: T | null; sources: ReportSource[] };

/** Published content the reports put next to Google's numbers, read from the content tables. */
export type PublishedArticleFacts = {
  articleId: string;
  language: AnalyticsLanguage;
  title: string;
  slug: string;
  type: string | null;
  section: { slug: string; name: string } | null;
  storyFile: { slug: string; name: string } | null;
  firstPublishedAt: string;
  isBreaking: boolean;
};

export type BriefFacts = { language: AnalyticsLanguage; briefDate: string; publishedAt: string | null; items: { position: number; headline: string }[] };

export interface AnalyticsContent {
  /** Translations first published in the period (Kuwait days), newest first. */
  publishedIn(period: Period, language: AnalyticsLanguage | null): Promise<PublishedArticleFacts[]>;
  /** Every published translation of these articles. */
  byIds(articleIds: readonly string[]): Promise<PublishedArticleFacts[]>;
  /** The ids of articles first published in the last `days` days, for the median curve. */
  recentArticleIds(since: Date, limit: number): Promise<{ articleId: string; language: AnalyticsLanguage; firstPublishedAt: string }[]>;
  briefsIn(period: Period, language: AnalyticsLanguage | null): Promise<BriefFacts[]>;
  correctionsPerMonth(period: Period, language: AnalyticsLanguage | null): Promise<{ month: string; count: number }[]>;
  /** Site search (spec 09 search_query): the most searched terms and those that found nothing. */
  searchTerms(period: Period, language: AnalyticsLanguage | null, limit: number): Promise<{ top: { term: string; searches: number }[]; noResults: { term: string; searches: number }[] }>;
}

/** The AI assistant sites in Settings → AI crawlers (spec 11 §2.5). */
export interface AiReferrers {
  list(): Promise<string[]>;
}

export type FollowerCountRow = { id: string; platform: FollowerPlatform; recordedOn: string; followers: number; recordedBy: string | null };

export interface FollowerCounts {
  upsert(platform: FollowerPlatform, recordedOn: string, followers: number, recordedBy: string): Promise<FollowerCountRow>;
  find(id: string): Promise<FollowerCountRow | null>;
  update(id: string, followers: number): Promise<FollowerCountRow>;
  delete(id: string): Promise<void>;
  /** Rows in the period, plus the newest row of each platform on or before `asOf`. */
  inPeriod(period: Period): Promise<FollowerCountRow[]>;
  latestOnOrBefore(day: string): Promise<FollowerCountRow[]>;
  newestDay(): Promise<string | null>;
}

export type CrawlerVisitRow = { bot: string; botGroup: CrawlerBotGroup; day: string; path: string; verified: boolean; refused: boolean; visits: number };

export interface CrawlerReports {
  /** Rows grouped by bot, group, day, verified and refused (paths summed). */
  perBotDay(period: Period): Promise<Omit<CrawlerVisitRow, "path">[]>;
  topPaths(period: Period, limit: number): Promise<{ path: string; visits: number }[]>;
  /** Paths answer bots visited since the day. */
  answerBotPaths(sinceDay: string): Promise<Set<string>>;
}
