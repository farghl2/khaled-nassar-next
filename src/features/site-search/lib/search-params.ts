/** The search page's query (spec 09 §8): `?q=&section=&type=&period=&page=`, read leniently. */
export const SEARCH_PERIOD_OPTIONS = ["any", "week", "month", "year"] as const;
export type SearchPeriodOption = (typeof SEARCH_PERIOD_OPTIONS)[number];

export type SearchPageQuery = { q: string; section: string; type: string; period: SearchPeriodOption; page: number };

type Search = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Search stops at page 20 (200 results), as the server does. */
const MAX_PAGE = 20;

export function searchPageQuery(search: Search): SearchPageQuery {
  const period = first(search.period);
  const page = Number.parseInt(first(search.page), 10);
  const section = first(search.section);
  return {
    q: first(search.q).trim().slice(0, 100),
    section: UUID.test(section) ? section : "",
    type: /^[a-z_]{2,20}$/.test(first(search.type)) ? first(search.type) : "",
    period: (SEARCH_PERIOD_OPTIONS as readonly string[]).includes(period) ? (period as SearchPeriodOption) : "any",
    page: Number.isFinite(page) ? Math.min(Math.max(page, 1), MAX_PAGE) : 1,
  };
}

/** The address of the same search on another page ("Load more"), without empty filters. */
export function searchHref(language: string, query: SearchPageQuery, page: number): string {
  const params = new URLSearchParams({ q: query.q });
  if (query.section) params.set("section", query.section);
  if (query.type) params.set("type", query.type);
  if (query.period !== "any") params.set("period", query.period);
  if (page > 1) params.set("page", String(page));
  return `/${language}/search?${params.toString()}`;
}

/** The title split into plain and marked runs, from the server's [start, end) highlights. */
export function markedRuns(title: string, highlights: readonly (readonly [number, number])[]): { text: string; marked: boolean }[] {
  const runs: { text: string; marked: boolean }[] = [];
  let at = 0;
  for (const [start, end] of [...highlights].sort((a, b) => a[0] - b[0])) {
    if (start < at || end <= start || end > title.length) continue;
    if (start > at) runs.push({ text: title.slice(at, start), marked: false });
    runs.push({ text: title.slice(start, end), marked: true });
    at = end;
  }
  if (at < title.length) runs.push({ text: title.slice(at), marked: false });
  return runs;
}
