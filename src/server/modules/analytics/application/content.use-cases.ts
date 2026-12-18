import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { SourceGroup } from "@/shared/vocabulary/analytics";
import { AnalyticsArticleNotFoundError } from "../domain/analytics-errors";
import { daysBefore, kuwaitDay } from "../domain/kuwait-day";
import { resolveReportRequest, type ReportQuery } from "../domain/report-request";
import { groupOf } from "../domain/source-groups";
import { CACHE_TTL } from "./cached-google-read";
import type { AnalyticsLanguage } from "./ports/analytics-ports";
import type { Ga4Filter, Ga4Row, PublishedArticleFacts, ReportResult } from "./ports/report-ports";
import { articleIdOf, bucketOf, CONTENT_ID, dimension, ga, metric, platformLanguage, platformSource, readGa4, SITE_LANGUAGE, sumBy, TIME_DIMENSION, type ReportDeps } from "./report-kit";

export const CONTENT_SORTS = ["publishedAt", "views", "users", "engagementSeconds", "reached75", "shares", "platformViews"] as const;
export type ContentSort = (typeof CONTENT_SORTS)[number];
export type ContentQuery = ReportQuery & { section?: string | undefined; type?: string | undefined; storyFile?: string | undefined; sort: ContentSort; direction: "asc" | "desc"; page: number };

export type ContentRow = {
  articleId: string;
  language: AnalyticsLanguage;
  title: string;
  section: string | null;
  type: string | null;
  storyFile: string | null;
  publishedAt: string;
  views: number | null;
  users: number | null;
  engagementSeconds: number | null;
  reached75: number | null;
  shares: number | null;
  whatsappJoins: number | null;
  platformViews: number;
};
export type ContentTable = {
  rows: ContentRow[];
  total: number;
  page: number;
  pageSize: number;
  filters: { sections: { slug: string; name: string }[]; types: string[]; storyFiles: { slug: string; name: string }[] };
};

export const CONTENT_PAGE_SIZE = 25;

const eventCount = (name: string, more: Ga4Filter[] = []) => ({ filters: [{ field: "eventName", value: name }, ...more] });

/** A-STATS-06, A-STATS-13: every article published in the period with its numbers; filters, sort and pages on the server. */
export class GetContentTable {
  constructor(private readonly deps: ReportDeps) {}

  /** `all`: every matching row on one page, for the CSV export. */
  async execute(actor: Actor, query: ContentQuery, options: { all?: boolean } = {}): Promise<ReportResult<ContentTable>> {
    requirePermission(actor, "analytics");
    const request = resolveReportRequest(query, this.deps.clock.now());
    const { period } = request;
    const requests = [
      ga(request, period, [CONTENT_ID, SITE_LANGUAGE], ["screenPageViews", "activeUsers", "userEngagementDuration"], { limit: 10_000 }),
      ga(request, period, [CONTENT_ID], ["eventCount"], { ...eventCount("scroll_depth", [{ field: "customEvent:percent", value: "75" }]), limit: 10_000 }),
      ga(request, period, [CONTENT_ID], ["eventCount"], { ...eventCount("share_click"), limit: 10_000 }),
      ga(request, period, [CONTENT_ID], ["eventCount"], { ...eventCount("whatsapp_join_click"), limit: 10_000 }),
    ];
    const articles = await this.deps.content.publishedIn(period, platformLanguage(request));
    const [google, platformViews] = await Promise.all([readGa4(this.deps, "content", request, requests), this.deps.views.totals(articles.map((article) => article.articleId), period.from, period.to)]);
    const [pages = [], scrolls = [], shares = [], joins = []] = google.data ?? [];
    const byLanguage = new Map(pages.map((row) => [`${dimension(row, 0)}|${dimension(row, 1)}`, row]));
    const perArticle = (rows: Ga4Row[]) => new Map(rows.map((row) => [dimension(row), metric(row)]));
    const [scrolled, shared, joined] = [perArticle(scrolls), perArticle(shares), perArticle(joins)];
    const known = google.data !== null;
    const rows: ContentRow[] = articles.map((article) => {
      const id = `a_${article.articleId}`;
      const page = byLanguage.get(`${id}|${article.language}`);
      const users = page ? metric(page, 1) : 0;
      return {
        articleId: article.articleId,
        language: article.language,
        title: article.title,
        section: article.section?.slug ?? null,
        type: article.type,
        storyFile: article.storyFile?.slug ?? null,
        publishedAt: article.firstPublishedAt,
        views: known ? metric(page, 0) : null,
        users: known ? users : null,
        engagementSeconds: known ? (users > 0 ? Math.round(metric(page, 2) / users) : 0) : null,
        reached75: known ? (scrolled.get(id) ?? 0) : null,
        shares: known ? (shared.get(id) ?? 0) : null,
        whatsappJoins: known ? (joined.get(id) ?? 0) : null,
        platformViews: platformViews.get(article.articleId) ?? 0,
      };
    });
    const filtered = rows.filter((row) => (!query.section || row.section === query.section) && (!query.type || row.type === query.type) && (!query.storyFile || row.storyFile === query.storyFile));
    const sign = query.direction === "asc" ? 1 : -1;
    const sortKey = query.sort;
    filtered.sort((a, b) => {
      const order = sortKey === "publishedAt" ? a.publishedAt.localeCompare(b.publishedAt) : (a[sortKey] ?? -1) - (b[sortKey] ?? -1);
      return order * sign || b.publishedAt.localeCompare(a.publishedAt);
    });
    const unique = <T>(items: (T | null)[], key: (item: T) => string) => [...new Map(items.flatMap((item) => (item ? [[key(item), item] as const] : []))).values()];
    return {
      data: {
        rows: options.all ? filtered : filtered.slice((query.page - 1) * CONTENT_PAGE_SIZE, query.page * CONTENT_PAGE_SIZE),
        total: filtered.length,
        page: query.page,
        pageSize: CONTENT_PAGE_SIZE,
        filters: {
          sections: unique(articles.map((article) => article.section), (section) => section.slug),
          types: unique(articles.map((article) => article.type), (type) => type),
          storyFiles: unique(articles.map((article) => article.storyFile), (file) => file.slug),
        },
      },
      sources: [google.source, platformSource(this.deps)],
    };
  }
}

export type ArticleReport = {
  article: { articleId: string; translations: { language: AnalyticsLanguage; title: string; slug: string; firstPublishedAt: string }[] };
  views: number | null;
  users: number | null;
  engagementSeconds: number | null;
  siteEngagementSeconds: number | null;
  platformViews: { language: AnalyticsLanguage; views: number }[];
  /** Views per hour for the first 72 hours, next to the median of recent articles. */
  curve: { hour: number; views: number; median: number | null }[] | null;
  daily: { bucket: string; views: number }[];
  sources: { group: SourceGroup; users: number }[];
  scroll: { percent: number; readers: number }[];
  shares: { channel: string; count: number }[];
  languages: { language: AnalyticsLanguage; views: number; users: number; engagementSeconds: number }[];
};

const HOUR_MS = 60 * 60 * 1000;
const CURVE_HOURS = 72;

/** A GA4 dateHour (Kuwait time) as hours after an instant. */
export function hoursAfter(dateHour: string, since: string): number {
  const instant = Date.UTC(Number(dateHour.slice(0, 4)), Number(dateHour.slice(4, 6)) - 1, Number(dateHour.slice(6, 8)), Number(dateHour.slice(8, 10))) - 3 * HOUR_MS;
  return Math.floor((instant - Date.parse(since)) / HOUR_MS);
}

export function median(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
}

/** A-STATS-07: one article's report, against the median of articles published in the last 60 days. */
export class GetArticleReport {
  constructor(private readonly deps: ReportDeps) {}

  async execute(actor: Actor, articleId: string, query: ReportQuery): Promise<ReportResult<ArticleReport>> {
    requirePermission(actor, "analytics");
    const request = resolveReportRequest(query, this.deps.clock.now());
    const translations = await this.deps.content.byIds([articleId]);
    if (translations.length === 0) throw new AnalyticsArticleNotFoundError();
    const first = translations.map((translation) => translation.firstPublishedAt).sort()[0]!;
    const id = `a_${articleId}`;
    const only = [{ field: CONTENT_ID, value: id }];
    const { period } = request;
    const launch = { from: kuwaitDay(new Date(first)), to: daysBefore(kuwaitDay(new Date(first)), -3) };
    const requests = [
      ga(request, period, [], ["screenPageViews", "activeUsers", "userEngagementDuration"], { filters: only }),
      ga(request, period, [], ["activeUsers", "userEngagementDuration"]),
      ga(request, launch, ["dateHour"], ["screenPageViews"], { filters: only, limit: 200 }),
      ga(request, period, ["date"], ["screenPageViews"], { filters: only, limit: 800 }),
      ga(request, period, ["sessionSource", "sessionMedium", "sessionCampaignName"], ["activeUsers"], { filters: only, limit: 250 }),
      ga(request, period, ["customEvent:percent"], ["eventCount"], { filters: [...only, { field: "eventName", value: "scroll_depth" }] }),
      ga(request, period, ["customEvent:channel"], ["eventCount"], { filters: [...only, { field: "eventName", value: "share_click" }] }),
      ga({ ...request, language: "all" }, period, [SITE_LANGUAGE], ["screenPageViews", "activeUsers", "userEngagementDuration"], { filters: only }),
    ];
    const [google, medianCurve, referrers, platformViews] = await Promise.all([
      readGa4(this.deps, "article", request, requests),
      this.medianCurve(),
      this.deps.referrers.list(),
      this.deps.views.perLanguage(articleId, period.from, period.to),
    ]);
    const article = { articleId, translations: translations.map(({ language, title, slug, firstPublishedAt }) => ({ language, title, slug, firstPublishedAt })) };
    if (!google.data) {
      const empty = { views: null, users: null, engagementSeconds: null, siteEngagementSeconds: null, curve: null, daily: [], sources: [], scroll: [], shares: [], languages: [] };
      return { data: { article, platformViews, ...empty }, sources: [google.source, platformSource(this.deps)] };
    }
    const [totals = [], site = [], hours = [], days = [], sourceRows = [], scroll = [], shares = [], languages = []] = google.data;
    const perUser = (row: Ga4Row | undefined, users: number, seconds: number) => (metric(row, users) > 0 ? Math.round(metric(row, seconds) / metric(row, users)) : 0);
    const byHour = sumBy(hours, (row) => String(hoursAfter(dimension(row), first)), (row) => metric(row));
    return {
      data: {
        article,
        views: metric(totals[0], 0),
        users: metric(totals[0], 1),
        engagementSeconds: perUser(totals[0], 1, 2),
        siteEngagementSeconds: perUser(site[0], 0, 1),
        platformViews,
        curve: Array.from({ length: CURVE_HOURS }, (_, hour) => ({ hour, views: byHour.get(String(hour)) ?? 0, median: medianCurve?.[hour] ?? null })),
        daily: days.map((row) => ({ bucket: `${dimension(row).slice(0, 4)}-${dimension(row).slice(4, 6)}-${dimension(row).slice(6, 8)}`, views: metric(row) })).sort((a, b) => a.bucket.localeCompare(b.bucket)),
        sources: [...sumBy(sourceRows, (row) => groupOf({ source: dimension(row, 0), medium: dimension(row, 1), campaign: dimension(row, 2) }, referrers), (row) => metric(row))]
          .map(([group, users]) => ({ group: group as SourceGroup, users }))
          .sort((a, b) => b.users - a.users),
        scroll: [25, 50, 75, 100].map((percent) => ({ percent, readers: metric(scroll.find((row) => dimension(row) === String(percent))) })),
        shares: shares.map((row) => ({ channel: dimension(row), count: metric(row) })).sort((a, b) => b.count - a.count),
        languages: languages.flatMap((row) => (dimension(row) === "ar" || dimension(row) === "en" ? [{ language: dimension(row) as AnalyticsLanguage, views: metric(row, 0), users: metric(row, 1), engagementSeconds: perUser(row, 1, 2) }] : [])),
      },
      sources: [google.source, platformSource(this.deps)],
    };
  }

  /** The median views per hour since publishing of up to 40 articles of the last 60 days, kept a day. */
  private async medianCurve(): Promise<number[] | null> {
    const now = this.deps.clock.now();
    const recent = await this.deps.content.recentArticleIds(new Date(now.getTime() - 60 * 24 * HOUR_MS), 40);
    if (recent.length === 0) return null;
    const period = { from: daysBefore(kuwaitDay(now), 63), to: kuwaitDay(now) };
    const requests = [{ dimensions: [CONTENT_ID, "dateHour"], metrics: ["screenPageViews"], period, inList: { field: CONTENT_ID, values: [...new Set(recent.map((entry) => `a_${entry.articleId}`))] }, limit: 100_000 }];
    const google = await readGa4(this.deps, "median-curve", null, requests, CACHE_TTL.day);
    if (!google.data) return null;
    const published = new Map<string, string>();
    for (const entry of recent) if (!published.has(entry.articleId) || entry.firstPublishedAt < published.get(entry.articleId)!) published.set(entry.articleId, entry.firstPublishedAt);
    const perArticle = new Map<string, number[]>();
    for (const row of google.data[0] ?? []) {
      const articleId = articleIdOf(dimension(row, 0));
      const since = articleId ? published.get(articleId) : undefined;
      if (!articleId || !since) continue;
      const hour = hoursAfter(dimension(row, 1), since);
      if (hour < 0 || hour >= CURVE_HOURS) continue;
      const curve = perArticle.get(articleId) ?? new Array<number>(CURVE_HOURS).fill(0);
      curve[hour] = (curve[hour] ?? 0) + metric(row);
      perArticle.set(articleId, curve);
    }
    const curves = [...published.keys()].map((articleId) => perArticle.get(articleId) ?? new Array<number>(CURVE_HOURS).fill(0));
    return Array.from({ length: CURVE_HOURS }, (_, hour) => median(curves.map((curve) => curve[hour] ?? 0)));
  }
}

type CompareRow = { key: string; label: string; views: number; articles: number };
export type Compare = { sections: CompareRow[]; types: CompareRow[]; storyFiles: CompareRow[] };

/** A-STATS-08: sections, article types and story files side by side, in total and per article. */
export class GetCompare {
  constructor(private readonly deps: ReportDeps) {}

  async execute(actor: Actor, query: ReportQuery): Promise<ReportResult<Compare>> {
    requirePermission(actor, "analytics");
    const request = resolveReportRequest(query, this.deps.clock.now());
    const views = (field: string) => ga(request, request.period, [field], ["screenPageViews"], { limit: 200 });
    const requests = [views("customEvent:section"), views("customEvent:content_type"), views("customEvent:story_file")];
    const [google, articles] = await Promise.all([readGa4(this.deps, "compare", request, requests), this.deps.content.publishedIn(request.period, platformLanguage(request))]);
    const rowsOf = (rows: Ga4Row[] | undefined, pick: (article: PublishedArticleFacts) => { key: string; label: string } | null): CompareRow[] => {
      const counted = new Map<string, { label: string; articles: number }>();
      for (const article of articles) {
        const item = pick(article);
        if (!item) continue;
        counted.set(item.key, { label: item.label, articles: (counted.get(item.key)?.articles ?? 0) + 1 });
      }
      const viewed = new Map((rows ?? []).map((row) => [dimension(row), metric(row)]));
      const keys = new Set([...counted.keys(), ...[...viewed.keys()].filter((key) => key !== "(not set)" && key !== "")]);
      return [...keys].map((key) => ({ key, label: counted.get(key)?.label ?? key, views: viewed.get(key) ?? 0, articles: counted.get(key)?.articles ?? 0 })).sort((a, b) => b.views - a.views);
    };
    const data = google.data;
    return {
      data: {
        sections: rowsOf(data?.[0], (article) => (article.section ? { key: article.section.slug, label: article.section.name } : null)),
        types: rowsOf(data?.[1], (article) => (article.type ? { key: article.type, label: article.type } : null)),
        storyFiles: rowsOf(data?.[2], (article) => (article.storyFile ? { key: article.storyFile.slug, label: article.storyFile.name } : null)),
      },
      sources: [google.source, platformSource(this.deps)],
    };
  }
}

export type ReaderActions = {
  totals: { event: "whatsapp_join_click" | "share_click"; count: number; previous: number | null }[];
  overTime: { bucket: string; whatsappJoins: number; shares: number }[];
  funnel: { viewed: number; reached75: number; acted: number };
};

const ACTIONS = ["whatsapp_join_click", "share_click"] as const;

/** A-STATS-13: what readers do: join the WhatsApp channel, share; and the reading funnel. */
export class GetReaderActions {
  constructor(private readonly deps: ReportDeps) {}

  async execute(actor: Actor, query: ReportQuery): Promise<ReportResult<ReaderActions>> {
    requirePermission(actor, "analytics");
    const request = resolveReportRequest(query, this.deps.clock.now());
    const { period, comparison } = request;
    const time = TIME_DIMENSION[request.granularity];
    const actions = { inList: { field: "eventName", values: [...ACTIONS] } };
    const requests = [
      ga(request, period, ["eventName"], ["eventCount"], actions),
      ga(request, comparison ?? period, ["eventName"], ["eventCount"], actions),
      ga(request, period, [time, "eventName"], ["eventCount"], { ...actions, limit: 10_000 }),
      ga(request, period, ["eventName", "customEvent:percent"], ["eventCount"], { inList: { field: "eventName", values: ["page_view", "scroll_depth"] }, filters: [{ field: CONTENT_ID, value: "a_", match: "beginsWith" }] }),
    ];
    const google = await readGa4(this.deps, "actions", request, requests);
    if (!google.data) return { data: null, sources: [google.source] };
    const [now = [], before = [], overTime = [], funnel = []] = google.data;
    const count = (rows: Ga4Row[], event: string) => metric(rows.find((row) => dimension(row) === event));
    const timeline = new Map<string, { whatsappJoins: number; shares: number }>();
    for (const row of overTime) {
      const bucket = bucketOf(dimension(row), request.granularity);
      const entry = timeline.get(bucket) ?? { whatsappJoins: 0, shares: 0 };
      if (dimension(row, 1) === "whatsapp_join_click") entry.whatsappJoins += metric(row);
      if (dimension(row, 1) === "share_click") entry.shares += metric(row);
      timeline.set(bucket, entry);
    }
    return {
      data: {
        totals: ACTIONS.map((event) => ({ event, count: count(now, event), previous: comparison ? count(before, event) : null })),
        overTime: [...timeline].map(([bucket, entry]) => ({ bucket, ...entry })).sort((a, b) => a.bucket.localeCompare(b.bucket)),
        funnel: {
          viewed: metric(funnel.find((row) => dimension(row, 0) === "page_view")),
          reached75: metric(funnel.find((row) => dimension(row, 0) === "scroll_depth" && dimension(row, 1) === "75")),
          acted: count(now, "whatsapp_join_click") + count(now, "share_click"),
        },
      },
      sources: [google.source],
    };
  }
}
