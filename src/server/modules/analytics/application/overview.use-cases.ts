import { can, requireAnyPermission, requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { SourceGroup } from "@/shared/vocabulary/analytics";
import { followerReminderDue } from "../domain/follower-count";
import { kuwaitDay } from "../domain/kuwait-day";
import { kpi, summaryLineOf, weeklyAverage, type Kpi, type SummaryLine } from "../domain/overview";
import { resolveReportRequest, type Period, type ReportQuery, type ReportRequest } from "../domain/report-request";
import { groupOf } from "../domain/source-groups";
import type { AnalyticsLanguage } from "./ports/analytics-ports";
import type { Ga4Request, Ga4Row, ReportResult } from "./ports/report-ports";
import { articleIdOf, CONTENT_ID, dimension, ga, metric, platformLanguage, platformSource, readGa4, SITE_LANGUAGE, sumBy, type ReportDeps } from "./report-kit";

export type Overview = {
  summary: SummaryLine | null;
  users: Kpi | null;
  views: Kpi | null;
  /** Average engagement per user, in seconds. */
  engagementSeconds: Kpi | null;
  /** ★ The main success measure. */
  weeklyReturning: Kpi | null;
  whatsappFollowers: Kpi | null;
  articlesPublished: Kpi;
  platformViews: Kpi;
  usersOverTime: { bucket: string; users: number; views: number }[];
  topArticles: { articleId: string; language: AnalyticsLanguage; title: string; views: number }[];
  topSources: { group: SourceGroup; users: number }[];
  languages: { language: AnalyticsLanguage; views: number }[];
};

const SOURCE_DIMENSIONS = ["sessionSource", "sessionMedium", "sessionCampaignName"];

/** The overview's GA4 requests: totals, the trend, weekly returning readers, top content, sources and languages. */
export function overviewRequests(request: ReportRequest): Ga4Request[] {
  const { period, comparison } = request;
  const totals = (p: Period) => ga(request, p, [], ["activeUsers", "screenPageViews", "userEngagementDuration"]);
  const returning = (p: Period) => ga(request, p, ["isoYearIsoWeek"], ["activeUsers"], { filters: [{ field: "newVsReturning", value: "returning" }] });
  const sources = (p: Period) => ga(request, p, SOURCE_DIMENSIONS, ["activeUsers"], { limit: 250 });
  const before = comparison ?? period;
  return [
    totals(period),
    totals(before),
    ga(request, period, ["date"], ["activeUsers", "screenPageViews"]),
    returning(period),
    returning(before),
    ga(request, period, [CONTENT_ID], ["screenPageViews"], { orderBy: { metric: "screenPageViews" }, limit: 15 }),
    sources(period),
    sources(before),
    ga(request, period, [SITE_LANGUAGE], ["screenPageViews"]),
  ];
}

const groupUsers = (rows: Ga4Row[], referrers: string[]) => sumBy(rows, (row) => groupOf({ source: dimension(row, 0), medium: dimension(row, 1), campaign: dimension(row, 2) }, referrers), (row) => metric(row));

/** A-STATS-01: the overview of a period, Google's numbers next to the platform's own. */
export class GetOverview {
  constructor(private readonly deps: ReportDeps) {}

  async execute(actor: Actor, query: ReportQuery): Promise<ReportResult<Overview>> {
    requirePermission(actor, "analytics");
    return this.read(resolveReportRequest(query, this.deps.clock.now()));
  }

  /** Also used by the home card, which shares the cache of the 7-day overview. */
  async read(request: ReportRequest): Promise<ReportResult<Overview>> {
    const { deps } = this;
    const [google, referrers, platform] = await Promise.all([readGa4(deps, "overview", request, overviewRequests(request)), deps.referrers.list(), this.platform(request)]);
    const compare = request.comparison !== null;
    const reports = google.data;
    let googlePart: Pick<Overview, "summary" | "users" | "views" | "engagementSeconds" | "weeklyReturning" | "usersOverTime" | "topArticles" | "topSources" | "languages"> = {
      summary: null,
      users: null,
      views: null,
      engagementSeconds: null,
      weeklyReturning: null,
      usersOverTime: [],
      topArticles: [],
      topSources: [],
      languages: [],
    };
    if (reports) {
      const [now, before, trend, returningNow, returningBefore, content, sourcesNow, sourcesBefore, languages] = reports.map((rows) => rows ?? []) as Ga4Row[][];
      const days = trend!.map((row) => ({ bucket: `${dimension(row).slice(0, 4)}-${dimension(row).slice(4, 6)}-${dimension(row).slice(6, 8)}`, users: metric(row, 0), views: metric(row, 1) })).sort((a, b) => a.bucket.localeCompare(b.bucket));
      const total = (rows: Ga4Row[], index: number) => metric(rows[0], index);
      const perUser = (rows: Ga4Row[]) => (total(rows, 0) > 0 ? Math.round(total(rows, 2) / total(rows, 0)) : 0);
      const users = kpi(total(now!, 0), compare ? total(before!, 0) : null, days.map((day) => day.users));
      const views = kpi(total(now!, 1), compare ? total(before!, 1) : null, days.map((day) => day.views));
      const weekly = (rows: Ga4Row[]) => weeklyAverage(rows.map((row) => metric(row)));
      const groupsNow = groupUsers(sourcesNow!, referrers);
      const groupsBefore = groupUsers(sourcesBefore!, referrers);
      const gains = [...new Set([...groupsNow.keys(), ...groupsBefore.keys()])].map((group) => ({ group: group as SourceGroup, gain: (groupsNow.get(group) ?? 0) - (groupsBefore.get(group) ?? 0) }));
      googlePart = {
        summary: compare ? summaryLineOf({ views, users, groupGains: gains }) : null,
        users,
        views,
        engagementSeconds: kpi(perUser(now!), compare ? perUser(before!) : null),
        weeklyReturning: kpi(weekly(returningNow!), compare ? weekly(returningBefore!) : null),
        usersOverTime: days,
        topArticles: await this.topArticles(content!, request),
        topSources: [...groupsNow].map(([group, value]) => ({ group: group as SourceGroup, users: value })).sort((a, b) => b.users - a.users).slice(0, 5),
        languages: languages!.flatMap((row) => (dimension(row) === "ar" || dimension(row) === "en" ? [{ language: dimension(row) as AnalyticsLanguage, views: metric(row) }] : [])),
      };
    }
    return { data: { ...googlePart, ...platform }, sources: [google.source, platformSource(deps), { kind: "manual", status: "ok", asOf: null }] };
  }

  private async topArticles(rows: Ga4Row[], request: ReportRequest) {
    const top = rows.flatMap((row) => {
      const articleId = articleIdOf(dimension(row));
      return articleId ? [{ articleId, views: metric(row) }] : [];
    });
    const facts = await this.deps.content.byIds(top.map((entry) => entry.articleId));
    const preferred = platformLanguage(request) ?? "ar";
    return top
      .flatMap((entry) => {
        const translations = facts.filter((fact) => fact.articleId === entry.articleId);
        const fact = translations.find((translation) => translation.language === preferred) ?? translations[0];
        return fact ? [{ articleId: entry.articleId, language: fact.language, title: fact.title, views: entry.views }] : [];
      })
      .slice(0, 5);
  }

  private async platform(request: ReportRequest): Promise<Pick<Overview, "whatsappFollowers" | "articlesPublished" | "platformViews">> {
    const { deps } = this;
    const language = platformLanguage(request);
    const { period, comparison } = request;
    const [published, publishedBefore, views, viewsBefore, followers, followersBefore] = await Promise.all([
      deps.content.publishedIn(period, language),
      comparison ? deps.content.publishedIn(comparison, language) : null,
      deps.views.total(language, period.from, period.to),
      comparison ? deps.views.total(language, comparison.from, comparison.to) : null,
      deps.followers.latestOnOrBefore(period.to),
      comparison ? deps.followers.latestOnOrBefore(comparison.to) : null,
    ]);
    const whatsapp = (rows: { platform: string; followers: number }[]) => {
      const channel = rows.filter((row) => row.platform === "whatsapp_ar" || row.platform === "whatsapp_en");
      return channel.length > 0 ? channel.reduce((sum, row) => sum + row.followers, 0) : null;
    };
    const followersNow = whatsapp(followers);
    const followersThen = followersBefore ? whatsapp(followersBefore) : null;
    return {
      articlesPublished: kpi(published.length, publishedBefore ? publishedBefore.length : null),
      platformViews: kpi(views, viewsBefore),
      whatsappFollowers: followersNow === null ? null : kpi(followersNow, followersThen),
    };
  }
}

export type AnalyticsHomeCard = { users: number | null; views: number | null; weeklyReturning: number | null; followerReminderDue: boolean | null };

const HOME_CARD_WAIT_MS = 5_000;

/** The dashboard home's card (A-STATS-01): last 7 days from the overview's cache; never waits on Google more than 5 s. */
export class GetAnalyticsHomeCard {
  constructor(
    private readonly overview: GetOverview,
    private readonly deps: ReportDeps,
  ) {}

  async execute(actor: Actor): Promise<ReportResult<AnalyticsHomeCard>> {
    requireAnyPermission(actor, ["analytics", "followers"]);
    const reminder = can(actor, "followers") ? followerReminderDue(await this.deps.followers.newestDay(), kuwaitDay(this.deps.clock.now())) : null;
    if (!can(actor, "analytics")) return { data: { users: null, views: null, weeklyReturning: null, followerReminderDue: reminder }, sources: [] };
    const request = resolveReportRequest({ range: "7d", compare: "previous", language: "all" }, this.deps.clock.now());
    const waited = await Promise.race([this.overview.read(request), new Promise<null>((resolve) => setTimeout(() => resolve(null), HOME_CARD_WAIT_MS))]);
    if (!waited) return { data: { users: null, views: null, weeklyReturning: null, followerReminderDue: reminder }, sources: [{ kind: "ga4", status: "failing", asOf: null }] };
    const data = waited.data;
    return {
      data: { users: data?.users?.value ?? null, views: data?.views?.value ?? null, weeklyReturning: data?.weeklyReturning?.value ?? null, followerReminderDue: reminder },
      sources: waited.sources.filter((source) => source.kind === "ga4"),
    };
  }
}
