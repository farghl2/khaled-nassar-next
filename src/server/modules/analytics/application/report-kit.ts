import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { Granularity } from "@/shared/vocabulary/analytics";
import type { Period, ReportRequest } from "../domain/report-request";
import { CACHE_TTL, type CachedGoogleRead } from "./cached-google-read";
import type { AnalyticsLanguage, ArticleViewCounter } from "./ports/analytics-ports";
import type { AiReferrers, AnalyticsContent, CrawlerReports, FollowerCounts, Ga4Reports, Ga4Request, Ga4Row, GoogleResult, ReportSource, SearchConsoleReports } from "./ports/report-ports";

/** What every report use case is built from (spec 11 §4). */
export type ReportDeps = {
  clock: ClockPort;
  google: CachedGoogleRead;
  ga4: Ga4Reports;
  searchConsole: SearchConsoleReports;
  content: AnalyticsContent;
  views: ArticleViewCounter;
  followers: FollowerCounts;
  crawlers: CrawlerReports;
  referrers: AiReferrers;
};

export const SITE_LANGUAGE = "customEvent:site_language";
export const CONTENT_ID = "customEvent:content_id";

/** The GA4 time dimension of each granularity; GA4 days and hours are in the property's time zone (Asia/Kuwait). */
export const TIME_DIMENSION: Record<Granularity, string> = { hour: "dateHour", day: "date", week: "isoYearIsoWeek", month: "yearMonth" };

/** One GA4 request with the report's language filter added. */
export function ga(request: ReportRequest, period: Period, dimensions: string[], metrics: string[], more: Omit<Ga4Request, "dimensions" | "metrics" | "period"> = {}): Ga4Request {
  const filters = [...(more.filters ?? []), ...(request.language === "all" ? [] : [{ field: SITE_LANGUAGE, value: request.language }])];
  return { ...more, dimensions, metrics, period, ...(filters.length > 0 ? { filters } : {}) };
}

/** The custom dimensions (`customEvent:x` → `x`) a set of requests needs, for "waiting for dimension". */
export function customDimensionsOf(requests: readonly Ga4Request[]): string[] {
  const names = new Set<string>();
  for (const request of requests) for (const field of [...request.dimensions, ...(request.filters ?? []).map((filter) => filter.field), ...(request.inList ? [request.inList.field] : [])]) if (field.startsWith("customEvent:")) names.add(field.slice("customEvent:".length));
  return [...names].sort();
}

export const ttlOf = (request: ReportRequest) => (request.partial ? CACHE_TTL.today : CACHE_TTL.past);

export const platformLanguage = (request: ReportRequest): AnalyticsLanguage | null => (request.language === "all" ? null : request.language);

/** A GA4 time value as the dashboard's bucket: 2026-12-18T09, 2026-12-18, 2026-W51, 2026-12. */
export function bucketOf(value: string, granularity: Granularity): string {
  if (granularity === "hour") return `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}T${value.slice(8, 10)}`;
  if (granularity === "day") return `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}`;
  if (granularity === "week") return `${value.slice(0, 4)}-W${value.slice(4, 6)}`;
  return `${value.slice(0, 4)}-${value.slice(4, 6)}`;
}

export const metric = (row: Ga4Row | undefined, index = 0) => row?.metrics[index] ?? 0;
export const dimension = (row: Ga4Row, index = 0) => row.dimensions[index] ?? "";

/** Sums rows by a key. */
export function sumBy<T>(items: readonly T[], key: (item: T) => string, value: (item: T) => number): Map<string, number> {
  const sums = new Map<string, number>();
  for (const item of items) sums.set(key(item), (sums.get(key(item)) ?? 0) + value(item));
  return sums;
}

export const byBucket = <T extends { bucket: string }>(rows: T[]) => rows.sort((a, b) => a.bucket.localeCompare(b.bucket));

/** The article id of a `content_id` (`a_{id}`), or null for other pages. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** The article id in a GA `content_id` ("a_<uuid>"); anything else GA holds (old or mistyped values) is no article. */
export const articleIdOf = (contentId: string) => (contentId.startsWith("a_") && UUID.test(contentId.slice(2)) ? contentId.slice(2) : null);

/** Reads GA4 through the cache: the raw rows are kept, so edits to the source groups apply to old answers. */
export function readGa4(deps: ReportDeps, report: string, request: ReportRequest | null, requests: Ga4Request[], ttlMs?: number) {
  return deps.google.read<Ga4Row[][]>(
    { report, kind: "ga4", parts: requests, ttlMs: ttlMs ?? (request ? ttlOf(request) : CACHE_TTL.past), customDimensions: customDimensionsOf(requests) },
    (ids): Promise<GoogleResult<Ga4Row[][]>> => deps.ga4.run(ids.credentials, ids.propertyId, requests),
  );
}

export const platformSource = (deps: ReportDeps): ReportSource => ({ kind: "platform", status: "ok", asOf: deps.clock.now().toISOString() });
