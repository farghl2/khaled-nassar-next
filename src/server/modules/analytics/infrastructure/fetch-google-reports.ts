import type { GoogleClient, GoogleCredentials } from "@/server/platform/google/google-client";
import type { Ga4Filter, Ga4RealtimeRequest, Ga4Reports, Ga4Request, Ga4Row, GoogleResult, SearchConsoleReports, SearchConsoleRow } from "../application/ports/report-ports";

const BATCH = 5;
const REPORT_TIMEOUT_MS = 20_000;

const stringFilter = (filter: Ga4Filter) => ({ filter: { fieldName: filter.field, stringFilter: { matchType: { exact: "EXACT", beginsWith: "BEGINS_WITH", contains: "CONTAINS" }[filter.match ?? "exact"], value: filter.value } } });

/** A request in the GA4 Data API's words (runReport body). */
export function ga4Body(request: Ga4Request) {
  const expressions = [...(request.filters ?? []).map(stringFilter), ...(request.inList ? [{ filter: { fieldName: request.inList.field, inListFilter: { values: request.inList.values } } }] : [])];
  return {
    dateRanges: [{ startDate: request.period.from, endDate: request.period.to }],
    dimensions: request.dimensions.map((name) => ({ name })),
    metrics: request.metrics.map((name) => ({ name })),
    ...(expressions.length === 1 ? { dimensionFilter: expressions[0] } : expressions.length > 1 ? { dimensionFilter: { andGroup: { expressions } } } : {}),
    ...(request.orderBy ? { orderBys: [{ desc: !request.ascending, ...("metric" in request.orderBy ? { metric: { metricName: request.orderBy.metric } } : { dimension: { dimensionName: request.orderBy.dimension } }) }] } : {}),
    limit: String(request.limit ?? 1_000),
    keepEmptyRows: false,
  };
}

type Ga4Answer = { rows?: { dimensionValues?: { value?: string }[]; metricValues?: { value?: string }[] }[] };

export function ga4Rows(answer: Ga4Answer): Ga4Row[] {
  return (answer.rows ?? []).map((row) => ({ dimensions: (row.dimensionValues ?? []).map((value) => value.value ?? ""), metrics: (row.metricValues ?? []).map((value) => Number(value.value ?? 0) || 0) }));
}

/** GA4 Data API: `batchRunReports` (five reports a call) and `runRealtimeReport`. */
export class FetchGa4Reports implements Ga4Reports {
  constructor(private readonly client: GoogleClient) {}

  async run(credentials: GoogleCredentials, propertyId: string, requests: readonly Ga4Request[]): Promise<GoogleResult<Ga4Row[][]>> {
    const batches: Ga4Request[][] = [];
    for (let start = 0; start < requests.length; start += BATCH) batches.push(requests.slice(start, start + BATCH));
    const url = `${this.client.hosts.analyticsData}/v1beta/properties/${encodeURIComponent(propertyId)}:batchRunReports`;
    const answers = await Promise.all(batches.map((batch) => this.client.call(credentials, url, { method: "POST", body: { requests: batch.map(ga4Body) }, timeoutMs: REPORT_TIMEOUT_MS })));
    const reports: Ga4Row[][] = [];
    for (const answer of answers) {
      if (!answer.ok) return answer;
      reports.push(...((answer.json as { reports?: Ga4Answer[] }).reports ?? []).map(ga4Rows));
    }
    return { ok: true, value: reports };
  }

  async realtime(credentials: GoogleCredentials, propertyId: string, request: Ga4RealtimeRequest): Promise<GoogleResult<Ga4Row[]>> {
    const answer = await this.client.call(credentials, `${this.client.hosts.analyticsData}/v1beta/properties/${encodeURIComponent(propertyId)}:runRealtimeReport`, {
      method: "POST",
      body: {
        dimensions: request.dimensions.map((name) => ({ name })),
        metrics: request.metrics.map((name) => ({ name })),
        ...(request.minutesAgo ? { minuteRanges: [{ startMinutesAgo: request.minutesAgo.start, endMinutesAgo: request.minutesAgo.end }] } : {}),
        limit: String(request.limit ?? 10),
      },
    });
    return answer.ok ? { ok: true, value: ga4Rows(answer.json as Ga4Answer) } : answer;
  }
}

/** Search Console `searchAnalytics.query` (A-STATS-11). */
export class FetchSearchConsoleReports implements SearchConsoleReports {
  constructor(private readonly client: GoogleClient) {}

  async query(credentials: GoogleCredentials, site: string, request: { period: { from: string; to: string }; dimensions: ("query" | "page")[]; rowLimit: number }): Promise<GoogleResult<SearchConsoleRow[]>> {
    const answer = await this.client.call(credentials, `${this.client.hosts.searchConsole}/webmasters/v3/sites/${encodeURIComponent(site)}/searchAnalytics/query`, {
      method: "POST",
      body: { startDate: request.period.from, endDate: request.period.to, dimensions: request.dimensions, rowLimit: request.rowLimit, dataState: "final" },
      timeoutMs: REPORT_TIMEOUT_MS,
    });
    if (!answer.ok) return answer;
    const rows = (answer.json as { rows?: Partial<SearchConsoleRow>[] }).rows ?? [];
    return { ok: true, value: rows.map((row) => ({ keys: row.keys ?? [], clicks: row.clicks ?? 0, impressions: row.impressions ?? 0, ctr: row.ctr ?? 0, position: row.position ?? 0 })) };
  }
}
