/** Search filters (spec 09 §3.8): section, type, and a rolling period. Page size 10, up to page 20. */
export const SEARCH_PERIODS = ["any", "week", "month", "year"] as const;
export type SearchPeriod = (typeof SEARCH_PERIODS)[number];

export const SEARCH_PAGE_SIZE = 10;
export const MAX_SEARCH_PAGE = 20;

const DAYS: Record<Exclude<SearchPeriod, "any">, number> = { week: 7, month: 30, year: 365 };

/** The earliest publish date a period allows; null for "any time". */
export function periodStart(period: SearchPeriod, now: Date): Date | null {
  return period === "any" ? null : new Date(now.getTime() - DAYS[period] * 24 * 60 * 60 * 1000);
}
