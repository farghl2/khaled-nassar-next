import { createHash } from "node:crypto";
import type { CompareMode, Granularity, ReportLanguage, ReportRange } from "@/shared/vocabulary/analytics";
import { InvalidReportRangeError } from "./analytics-errors";
import { daysBefore, kuwaitDay } from "./kuwait-day";

/** Kuwait calendar days, both ends included (YYYY-MM-DD). */
export type Period = { from: string; to: string };

export type ReportQuery = { range: ReportRange; from?: string | undefined; to?: string | undefined; compare: CompareMode; language: ReportLanguage };

/** A report query read against the clock (spec 11 §3.1). */
export type ReportRequest = {
  range: ReportRange;
  period: Period;
  comparison: Period | null;
  language: ReportLanguage;
  granularity: Granularity;
  /** Days in the period. */
  days: number;
  /** The period ends today, so its last day is still partial. */
  partial: boolean;
};

const DAY_MS = 24 * 60 * 60 * 1000;
const FIXED_DAYS: Record<Exclude<ReportRange, "today" | "custom">, number> = { "7d": 7, "28d": 28, "90d": 90, "12m": 365 };
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export const daysBetween = (period: Period) => Math.round((Date.parse(`${period.to}T00:00:00Z`) - Date.parse(`${period.from}T00:00:00Z`)) / DAY_MS) + 1;

/** Hours for up to 2 days, days up to 90, weeks up to a year, then months (A-STATS-02). */
export function granularityOf(days: number): Granularity {
  if (days <= 2) return "hour";
  if (days <= 90) return "day";
  if (days <= 366) return "week";
  return "month";
}

function yearEarlier(day: string): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCFullYear(date.getUTCFullYear() - 1);
  return date.toISOString().slice(0, 10);
}

function comparisonOf(period: Period, mode: CompareMode): Period | null {
  if (mode === "none") return null;
  if (mode === "lastYear") return { from: yearEarlier(period.from), to: yearEarlier(period.to) };
  const length = daysBetween(period);
  return { from: daysBefore(period.from, length), to: daysBefore(period.from, 1) };
}

function isRealDay(value: string | undefined): value is string {
  return value !== undefined && DAY.test(value) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
}

/**
 * The period of a range in Kuwait days. "today" is today so far; 7d, 28d, 90d and 12m are whole days
 * ending yesterday, so a period is never compared while half-counted; a custom range is at most two
 * years back and ends today at the latest.
 */
export function resolveReportRequest(query: ReportQuery, now: Date): ReportRequest {
  const today = kuwaitDay(now);
  let period: Period;
  if (query.range === "today") period = { from: today, to: today };
  else if (query.range === "custom") {
    const fieldErrors: Record<string, string[]> = {};
    if (!isRealDay(query.from)) fieldErrors.from = ["A day as YYYY-MM-DD"];
    if (!isRealDay(query.to)) fieldErrors.to = ["A day as YYYY-MM-DD"];
    if (isRealDay(query.from) && isRealDay(query.to)) {
      if (query.from > query.to) fieldErrors.from = ["The start comes after the end"];
      if (query.to > today) fieldErrors.to = ["The end is after today"];
      if (query.from < daysBefore(today, 731)) fieldErrors.from = ["At most two years back"];
    }
    if (Object.keys(fieldErrors).length > 0) throw new InvalidReportRangeError(fieldErrors);
    period = { from: query.from!, to: query.to! };
  } else {
    const yesterday = daysBefore(today, 1);
    period = { from: daysBefore(yesterday, FIXED_DAYS[query.range] - 1), to: yesterday };
  }
  const days = daysBetween(period);
  return { range: query.range, period, comparison: comparisonOf(period, query.compare), language: query.language, granularity: granularityOf(days), days, partial: period.to === today };
}

function stable(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === "object") return Object.fromEntries(Object.keys(value).sort().map((key) => [key, stable((value as Record<string, unknown>)[key])]));
  return value;
}

/** The report_cache key: the report, what was asked and the GA4 property, so a new property never reads old rows. */
export function reportCacheKey(report: string, parts: unknown, propertyId: string): string {
  return `${report}:${createHash("sha256").update(JSON.stringify(stable({ parts, propertyId }))).digest("hex")}`;
}
