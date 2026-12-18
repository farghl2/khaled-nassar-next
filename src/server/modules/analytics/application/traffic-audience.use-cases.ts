import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { Granularity, SourceGroup } from "@/shared/vocabulary/analytics";
import { resolveReportRequest, type Period, type ReportQuery, type ReportRequest } from "../domain/report-request";
import { groupOf } from "../domain/source-groups";
import type { AnalyticsLanguage } from "./ports/analytics-ports";
import type { Ga4Filter, Ga4Row, ReportResult } from "./ports/report-ports";
import { bucketOf, byBucket, dimension, ga, metric, platformLanguage, platformSource, readGa4, SITE_LANGUAGE, sumBy, TIME_DIMENSION, type ReportDeps } from "./report-kit";

type Point = { bucket: string; users: number; views: number };

export type TrafficMarker = { kind: "article" | "breaking" | "brief"; at: string; title: string; path: string; views: number | null };
export type Traffic = { granularity: Granularity; series: Point[] | null; previous: Point[] | null; markers: TrafficMarker[] };

const series = (rows: Ga4Row[] | undefined, granularity: Granularity): Point[] => byBucket((rows ?? []).map((row) => ({ bucket: bucketOf(dimension(row), granularity), users: metric(row, 0), views: metric(row, 1) })));

/** A-STATS-02: users and views over time, with the period before, and what was published when. */
export class GetTraffic {
  constructor(private readonly deps: ReportDeps) {}

  async execute(actor: Actor, query: ReportQuery): Promise<ReportResult<Traffic>> {
    requirePermission(actor, "analytics");
    const request = resolveReportRequest(query, this.deps.clock.now());
    const time = TIME_DIMENSION[request.granularity];
    const over = (period: Period) => ga(request, period, [time], ["activeUsers", "screenPageViews"]);
    const requests = [over(request.period), ...(request.comparison ? [over(request.comparison)] : [])];
    const [google, markers] = await Promise.all([readGa4(this.deps, "traffic", request, requests), this.markers(request)]);
    return {
      data: { granularity: request.granularity, series: google.data ? series(google.data[0], request.granularity) : null, previous: google.data && request.comparison ? series(google.data[1], request.granularity) : null, markers },
      sources: [google.source, platformSource(this.deps)],
    };
  }

  /** Articles (breaking ones apart) and briefs published in the period, each with its platform views. */
  private async markers(request: ReportRequest): Promise<TrafficMarker[]> {
    const language = platformLanguage(request);
    const [articles, briefs] = await Promise.all([this.deps.content.publishedIn(request.period, language), this.deps.content.briefsIn(request.period, language)]);
    const views = await this.deps.views.totals(articles.map((article) => article.articleId), request.period.from, request.period.to);
    return [
      ...articles.map((article) => ({ kind: article.isBreaking ? ("breaking" as const) : ("article" as const), at: article.firstPublishedAt, title: article.title, path: `/dashboard/analytics/content/${article.articleId}`, views: views.get(article.articleId) ?? 0 })),
      ...briefs.flatMap((brief) => (brief.publishedAt ? [{ kind: "brief" as const, at: brief.publishedAt, title: brief.items[0]?.headline ?? brief.briefDate, path: `/${brief.language}/brief/${brief.briefDate}`, views: null }] : [])),
    ].sort((a, b) => a.at.localeCompare(b.at));
  }
}

export type Sources = {
  groups: { group: SourceGroup; users: number; sessions: number }[];
  overTime: { bucket: string; group: SourceGroup; users: number }[];
  campaigns: { campaign: string; clicks: number; views: number }[];
  referrers: { source: string; users: number }[];
};

const SOURCE = ["sessionSource", "sessionMedium", "sessionCampaignName"];
const groupOfRow = (row: Ga4Row, offset: number, referrers: string[]) => groupOf({ source: dimension(row, offset), medium: dimension(row, offset + 1), campaign: dimension(row, offset + 2) }, referrers);

/** A-STATS-03: where readers come from, grouped (§2.5), over time, WhatsApp campaigns and referring sites. */
export class GetSources {
  constructor(private readonly deps: ReportDeps) {}

  async execute(actor: Actor, query: ReportQuery): Promise<ReportResult<Sources>> {
    requirePermission(actor, "analytics");
    const request = resolveReportRequest(query, this.deps.clock.now());
    const { period, granularity } = request;
    const requests = [
      ga(request, period, SOURCE, ["activeUsers", "sessions"], { limit: 500 }),
      ga(request, period, [TIME_DIMENSION[granularity], ...SOURCE], ["activeUsers"], { limit: 10_000 }),
      ga(request, period, ["sessionCampaignName"], ["sessions", "screenPageViews"], { filters: [{ field: "sessionSource", value: "whatsapp" }], orderBy: { metric: "sessions" }, limit: 50 }),
      ga(request, period, ["sessionSource"], ["activeUsers"], { filters: [{ field: "sessionMedium", value: "referral" }], orderBy: { metric: "activeUsers" }, limit: 25 }),
    ];
    const [google, referrers] = await Promise.all([readGa4(this.deps, "sources", request, requests), this.deps.referrers.list()]);
    if (!google.data) return { data: null, sources: [google.source] };
    const [totals = [], overTime = [], campaigns = [], referring = []] = google.data;
    const users = sumBy(totals, (row) => groupOfRow(row, 0, referrers), (row) => metric(row, 0));
    const sessions = sumBy(totals, (row) => groupOfRow(row, 0, referrers), (row) => metric(row, 1));
    const timeline = sumBy(overTime, (row) => `${bucketOf(dimension(row), granularity)}|${groupOfRow(row, 1, referrers)}`, (row) => metric(row));
    return {
      data: {
        groups: [...users].map(([group, value]) => ({ group: group as SourceGroup, users: value, sessions: sessions.get(group) ?? 0 })).sort((a, b) => b.users - a.users),
        overTime: byBucket([...timeline].map(([key, value]) => {
          const [bucket, group] = key.split("|") as [string, SourceGroup];
          return { bucket, group, users: value };
        })),
        campaigns: campaigns.map((row) => ({ campaign: dimension(row), clicks: metric(row, 0), views: metric(row, 1) })),
        referrers: referring.map((row) => ({ source: dimension(row), users: metric(row) })),
      },
      sources: [google.source],
    };
  }
}

type Count = { key: string; users: number };
export type Audience = {
  countries: Count[];
  kuwaitCities: Count[];
  devices: Count[];
  operatingSystems: Count[];
  newVsReturning: { bucket: string; new: number; returning: number }[];
  siteLanguages: { language: AnalyticsLanguage; users: number }[];
  browserLanguages: Count[];
  /** Day of week 0 (Sunday) – 6 by hour 0–23, Kuwait time. */
  heatmap: { day: number; hour: number; users: number }[];
};

const counts = (rows: Ga4Row[] | undefined): Count[] => (rows ?? []).map((row) => ({ key: dimension(row), users: metric(row) })).sort((a, b) => b.users - a.users);

/** A-STATS-04: who the readers are and when they read (Kuwait time). */
export class GetAudience {
  constructor(private readonly deps: ReportDeps) {}

  async execute(actor: Actor, query: ReportQuery): Promise<ReportResult<Audience>> {
    requirePermission(actor, "analytics");
    const request = resolveReportRequest(query, this.deps.clock.now());
    const { period } = request;
    const time = request.granularity === "hour" ? "date" : TIME_DIMENSION[request.granularity];
    const top = (dimensions: string[], limit: number, filters?: Ga4Filter[]) => ga(request, period, dimensions, ["activeUsers"], { orderBy: { metric: "activeUsers" }, limit, ...(filters ? { filters } : {}) });
    const requests = [
      top(["country"], 15),
      top(["city"], 15, [{ field: "country", value: "Kuwait" }]),
      top(["deviceCategory"], 5),
      top(["operatingSystem"], 10),
      ga(request, period, [time, "newVsReturning"], ["activeUsers"], { limit: 2_000 }),
      top([SITE_LANGUAGE], 5),
      top(["language"], 10),
      ga(request, period, ["dayOfWeek", "hour"], ["activeUsers"], { limit: 200 }),
    ];
    const google = await readGa4(this.deps, "audience", request, requests);
    if (!google.data) return { data: null, sources: [google.source] };
    const [countries, cities, devices, systems, returning = [], siteLanguages = [], languages, heatmap = []] = google.data;
    const granularity = request.granularity === "hour" ? "day" : request.granularity;
    const split = new Map<string, { new: number; returning: number }>();
    for (const row of returning) {
      const bucket = bucketOf(dimension(row), granularity);
      const entry = split.get(bucket) ?? { new: 0, returning: 0 };
      if (dimension(row, 1) === "new") entry.new += metric(row);
      if (dimension(row, 1) === "returning") entry.returning += metric(row);
      split.set(bucket, entry);
    }
    return {
      data: {
        countries: counts(countries),
        kuwaitCities: counts(cities),
        devices: counts(devices),
        operatingSystems: counts(systems),
        newVsReturning: byBucket([...split].map(([bucket, entry]) => ({ bucket, ...entry }))),
        siteLanguages: siteLanguages.flatMap((row) => (dimension(row) === "ar" || dimension(row) === "en" ? [{ language: dimension(row) as AnalyticsLanguage, users: metric(row) }] : [])),
        browserLanguages: counts(languages),
        heatmap: heatmap.map((row) => ({ day: Number(dimension(row, 0)), hour: Number(dimension(row, 1)), users: metric(row) })),
      },
      sources: [google.source],
    };
  }
}
