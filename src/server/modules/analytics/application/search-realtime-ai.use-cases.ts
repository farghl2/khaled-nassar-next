import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { AiAssistant, ReportLanguage, SourceGroup } from "@/shared/vocabulary/analytics";
import { daysBefore, kuwaitDay } from "../domain/kuwait-day";
import { resolveReportRequest, type ReportQuery } from "../domain/report-request";
import { assistantOf, groupOf } from "../domain/source-groups";
import { CACHE_TTL } from "./cached-google-read";
import type { AnalyticsLanguage } from "./ports/analytics-ports";
import type { Ga4Row, GoogleResult, ReportResult, SearchConsoleRow } from "./ports/report-ports";
import { bucketOf, dimension, ga, metric, platformLanguage, platformSource, readGa4, sumBy, TIME_DIMENSION, type ReportDeps } from "./report-kit";

export type SearchReport = {
  site: { top: { term: string; searches: number }[]; noResults: { term: string; searches: number }[] };
  google: {
    queries: { query: string; language: AnalyticsLanguage | null; clicks: number; impressions: number; ctr: number; position: number }[];
    lowCtr: { page: string; impressions: number; ctr: number }[];
    averageCtr: number;
  } | null;
};

const languageOfPage = (page: string): AnalyticsLanguage | null => {
  const match = /^https?:\/\/[^/]+\/(ar|en)(\/|$)/.exec(page);
  return match ? (match[1] as AnalyticsLanguage) : null;
};

/** A-STATS-11: what readers search for on the site and on Google; Google pages that are seen but not opened. */
export class GetSearchReport {
  constructor(private readonly deps: ReportDeps) {}

  async execute(actor: Actor, query: ReportQuery): Promise<ReportResult<SearchReport>> {
    requirePermission(actor, "analytics");
    const request = resolveReportRequest(query, this.deps.clock.now());
    const { period } = request;
    const language = platformLanguage(request);
    const [site, google] = await Promise.all([
      this.deps.content.searchTerms(period, language, 20),
      this.deps.google.read<{ queries: SearchConsoleRow[]; pages: SearchConsoleRow[] }>({ report: "search", kind: "search_console", parts: { period }, ttlMs: CACHE_TTL.day }, async (ids): Promise<GoogleResult<{ queries: SearchConsoleRow[]; pages: SearchConsoleRow[] }>> => {
        if (ids.searchConsoleSite === "") return { ok: false, code: "not_found" };
        const [queries, pages] = await Promise.all([
          this.deps.searchConsole.query(ids.credentials, ids.searchConsoleSite, { period, dimensions: ["query", "page"], rowLimit: 1_000 }),
          this.deps.searchConsole.query(ids.credentials, ids.searchConsoleSite, { period, dimensions: ["page"], rowLimit: 500 }),
        ]);
        if (!queries.ok) return queries;
        if (!pages.ok) return pages;
        return { ok: true, value: { queries: queries.value, pages: pages.value } };
      }),
    ]);
    let googlePart: SearchReport["google"] = null;
    if (google.data) {
      const perQuery = new Map<string, { query: string; language: AnalyticsLanguage | null; clicks: number; impressions: number; positionSum: number }>();
      for (const row of google.data.queries) {
        const pageLanguage = languageOfPage(row.keys[1] ?? "");
        if (language && pageLanguage !== language) continue;
        const key = `${row.keys[0]}|${pageLanguage}`;
        const entry = perQuery.get(key) ?? { query: row.keys[0] ?? "", language: pageLanguage, clicks: 0, impressions: 0, positionSum: 0 };
        entry.clicks += row.clicks;
        entry.impressions += row.impressions;
        entry.positionSum += row.position * row.impressions;
        perQuery.set(key, entry);
      }
      const pages = google.data.pages.filter((row) => !language || languageOfPage(row.keys[0] ?? "") === language);
      const impressions = pages.reduce((sum, row) => sum + row.impressions, 0);
      const averageCtr = impressions > 0 ? pages.reduce((sum, row) => sum + row.clicks, 0) / impressions : 0;
      googlePart = {
        queries: [...perQuery.values()]
          .map((entry) => ({ query: entry.query, language: entry.language, clicks: entry.clicks, impressions: entry.impressions, ctr: entry.impressions > 0 ? entry.clicks / entry.impressions : 0, position: entry.impressions > 0 ? Math.round((entry.positionSum / entry.impressions) * 10) / 10 : 0 }))
          .sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions)
          .slice(0, 50),
        lowCtr: pages
          .filter((row) => row.impressions >= 100 && row.ctr < averageCtr / 2)
          .sort((a, b) => b.impressions - a.impressions)
          .slice(0, 20)
          .map((row) => ({ page: row.keys[0] ?? "", impressions: row.impressions, ctr: row.ctr })),
        averageCtr,
      };
    }
    return { data: { site, google: googlePart }, sources: [platformSource(this.deps), google.source] };
  }
}

export type Realtime = {
  activeUsers: number;
  perMinute: { minutesAgo: number; users: number }[];
  pages: { title: string; views: number }[];
  countries: { key: string; users: number }[];
  devices: { key: string; users: number }[];
  /** From today's standard report (§2.6): the real-time API has no traffic sources. */
  todaySources: { group: SourceGroup; users: number }[] | null;
};

/** A-STATS-10: readers on the site in the last 30 minutes, refreshed every minute. */
export class GetRealtime {
  constructor(private readonly deps: ReportDeps) {}

  async execute(actor: Actor, language: ReportLanguage): Promise<ReportResult<Realtime>> {
    requirePermission(actor, "analytics");
    const { deps } = this;
    type Live = { total: Ga4Row[]; minutes: Ga4Row[]; pages: Ga4Row[]; countries: Ga4Row[]; devices: Ga4Row[] };
    const today = resolveReportRequest({ range: "today", compare: "none", language }, deps.clock.now());
    const [live, sources, referrers] = await Promise.all([
      deps.google.read<Live>({ report: "realtime", kind: "ga4_realtime", parts: {}, ttlMs: CACHE_TTL.realtime }, async (ids): Promise<GoogleResult<Live>> => {
        const run = (dimensions: string[], metrics: string[], limit = 10) => deps.ga4.realtime(ids.credentials, ids.propertyId, { dimensions, metrics, limit, minutesAgo: { start: 29, end: 0 } });
        const answers = await Promise.all([run([], ["activeUsers"]), run(["minutesAgo"], ["activeUsers"], 30), run(["unifiedScreenName"], ["screenPageViews"]), run(["country"], ["activeUsers"]), run(["deviceCategory"], ["activeUsers"])]);
        const failed = answers.find((answer) => !answer.ok);
        if (failed && !failed.ok) return failed;
        const [total, minutes, pages, countries, devices] = answers.map((answer) => (answer.ok ? answer.value : []));
        return { ok: true, value: { total: total!, minutes: minutes!, pages: pages!, countries: countries!, devices: devices! } };
      }),
      readGa4(deps, "realtime-sources", today, [ga(today, today.period, ["sessionSource", "sessionMedium", "sessionCampaignName"], ["activeUsers"], { limit: 250 })]),
      deps.referrers.list(),
    ]);
    if (!live.data) return { data: null, sources: [live.source] };
    const keyed = (rows: Ga4Row[]) => rows.map((row) => ({ key: dimension(row), users: metric(row) })).sort((a, b) => b.users - a.users);
    const groups = sources.data ? sumBy(sources.data[0] ?? [], (row) => groupOf({ source: dimension(row, 0), medium: dimension(row, 1), campaign: dimension(row, 2) }, referrers), (row) => metric(row)) : null;
    return {
      data: {
        activeUsers: metric(live.data.total[0]),
        perMinute: Array.from({ length: 30 }, (_, minutesAgo) => ({ minutesAgo, users: metric(live.data!.minutes.find((row) => Number(dimension(row)) === minutesAgo)) })),
        pages: live.data.pages.map((row) => ({ title: dimension(row), views: metric(row) })).sort((a, b) => b.views - a.views),
        countries: keyed(live.data.countries),
        devices: keyed(live.data.devices),
        todaySources: groups ? [...groups].map(([group, users]) => ({ group: group as SourceGroup, users })).sort((a, b) => b.users - a.users) : null,
      },
      sources: [live.source, sources.source],
    };
  }
}

export type AiTraffic = {
  assistants: { assistant: AiAssistant; users: number }[];
  overTime: { bucket: string; assistant: AiAssistant; users: number }[];
  aiUsers: number;
  /** AI users as a share of all users, 0–1. */
  share: number;
  landingPages: { path: string; users: number }[];
};

/** A-STATS-16: readers sent by AI assistants (the sites listed in Settings → AI crawlers). */
export class GetAiTraffic {
  constructor(private readonly deps: ReportDeps) {}

  async execute(actor: Actor, query: ReportQuery): Promise<ReportResult<AiTraffic>> {
    requirePermission(actor, "analytics");
    const request = resolveReportRequest(query, this.deps.clock.now());
    const { period, granularity } = request;
    const requests = [
      ga(request, period, ["sessionSource", "sessionMedium"], ["activeUsers"], { limit: 1_000 }),
      ga(request, period, [TIME_DIMENSION[granularity], "sessionSource"], ["activeUsers"], { limit: 20_000 }),
      ga(request, period, ["landingPage", "sessionSource"], ["activeUsers"], { limit: 5_000 }),
    ];
    const [google, referrers] = await Promise.all([readGa4(this.deps, "ai-traffic", request, requests), this.deps.referrers.list()]);
    if (!google.data) return { data: null, sources: [google.source] };
    const [sources = [], overTime = [], landing = []] = google.data;
    const isAi = (row: Ga4Row, offset: number, medium = "referral") => groupOf({ source: dimension(row, offset), medium }, referrers) === "ai_assistants";
    const ai = sources.filter((row) => isAi(row, 0, dimension(row, 1)));
    const all = sources.reduce((sum, row) => sum + metric(row), 0);
    const aiUsers = ai.reduce((sum, row) => sum + metric(row), 0);
    const timeline = sumBy(overTime.filter((row) => isAi(row, 1)), (row) => `${bucketOf(dimension(row), granularity)}|${assistantOf(dimension(row, 1))}`, (row) => metric(row));
    return {
      data: {
        assistants: [...sumBy(ai, (row) => assistantOf(dimension(row)), (row) => metric(row))].map(([assistant, users]) => ({ assistant: assistant as AiAssistant, users })).sort((a, b) => b.users - a.users),
        overTime: [...timeline].map(([key, users]) => {
          const [bucket, assistant] = key.split("|") as [string, AiAssistant];
          return { bucket, assistant, users };
        }).sort((a, b) => a.bucket.localeCompare(b.bucket)),
        aiUsers,
        share: all > 0 ? aiUsers / all : 0,
        landingPages: [...sumBy(landing.filter((row) => isAi(row, 1)), (row) => dimension(row), (row) => metric(row))].map(([path, users]) => ({ path, users })).sort((a, b) => b.users - a.users).slice(0, 20),
      },
      sources: [google.source],
    };
  }
}

export type CrawlerActivity = {
  perDay: { day: string; group: "answer" | "training" | "other"; visits: number }[];
  bots: { bot: string; group: "answer" | "training" | "other"; visits: number; verified: number; refused: number }[];
  paths: { path: string; visits: number }[];
  /** Articles published 2 to 14 days ago that no answer bot has read yet. */
  unvisited: { articleId: string; language: AnalyticsLanguage; title: string; path: string; firstPublishedAt: string }[];
};

/** A-STATS-17: AI crawler visits counted by the site itself (§2.4). */
export class GetCrawlerActivity {
  constructor(private readonly deps: ReportDeps) {}

  async execute(actor: Actor, query: ReportQuery): Promise<ReportResult<CrawlerActivity>> {
    requirePermission(actor, "analytics");
    const now = this.deps.clock.now();
    const request = resolveReportRequest(query, now);
    const today = kuwaitDay(now);
    const recent = { from: daysBefore(today, 14), to: daysBefore(today, 2) };
    const [rows, paths, articles, visited] = await Promise.all([
      this.deps.crawlers.perBotDay(request.period),
      this.deps.crawlers.topPaths(request.period, 20),
      this.deps.content.publishedIn(recent, platformLanguage(request)),
      this.deps.crawlers.answerBotPaths(recent.from),
    ]);
    const cutoff = now.getTime() - 48 * 3_600_000;
    const bots = new Map<string, CrawlerActivity["bots"][number]>();
    for (const row of rows) {
      const entry = bots.get(row.bot) ?? { bot: row.bot, group: row.botGroup, visits: 0, verified: 0, refused: 0 };
      entry.visits += row.visits;
      if (row.verified) entry.verified += row.visits;
      if (row.refused) entry.refused += row.visits;
      bots.set(row.bot, entry);
    }
    return {
      data: {
        perDay: [...sumBy(rows, (row) => `${row.day}|${row.botGroup}`, (row) => row.visits)].map(([key, visits]) => {
          const [day, group] = key.split("|") as [string, "answer" | "training" | "other"];
          return { day, group, visits };
        }).sort((a, b) => a.day.localeCompare(b.day)),
        bots: [...bots.values()].sort((a, b) => b.visits - a.visits),
        paths,
        unvisited: articles
          .filter((article) => Date.parse(article.firstPublishedAt) <= cutoff && !visited.has(`/${article.language}/articles/${article.slug}`))
          .map((article) => ({ articleId: article.articleId, language: article.language, title: article.title, path: `/${article.language}/articles/${article.slug}`, firstPublishedAt: article.firstPublishedAt })),
      },
      sources: [platformSource(this.deps)],
    };
  }
}
