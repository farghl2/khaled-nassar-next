import type { Actor } from "@/server/platform/permissions/actor";
import { FixedClock } from "@/server/platform/clock/fixed-clock";
import type { FollowerPlatform } from "@/shared/vocabulary/analytics";
import type { Period } from "../../../domain/report-request";
import { CachedGoogleRead } from "../../cached-google-read";
import type { AnalyticsLanguage } from "../../ports/analytics-ports";
import type {
  AnalyticsContent,
  BriefFacts,
  CrawlerReports,
  CrawlerVisitRow,
  FollowerCountRow,
  FollowerCounts,
  Ga4RealtimeRequest,
  Ga4Reports,
  Ga4Request,
  Ga4Row,
  GoogleAccess,
  GoogleFailure,
  GoogleIds,
  GoogleResult,
  PublishedArticleFacts,
  SearchConsoleReports,
  SearchConsoleRow,
} from "../../ports/report-ports";
import type { ReportDeps } from "../../report-kit";
import { InMemoryArticleViewCounter, InMemoryReportCache } from "./in-memory-analytics";

export const actor = (permissions: string[], dashboardLanguage: "ar" | "en" = "ar"): Actor => ({
  id: "u1",
  name: "Khaled",
  email: "k@example.com",
  roleKey: "custom",
  roleName: { ar: "", en: "" },
  isOwner: false,
  permissions: new Set(permissions) as Actor["permissions"],
  dashboardLanguage,
});

export const row = (dimensions: string[], ...metrics: number[]): Ga4Row => ({ dimensions, metrics });

/** Answers each GA4 request with `answer(request)`; `failure` fails every call. Keeps what was asked. */
export class ScriptedGa4Reports implements Ga4Reports {
  requests: Ga4Request[] = [];
  realtimeRequests: Ga4RealtimeRequest[] = [];
  failure: GoogleFailure | null = null;

  constructor(public answer: (request: Ga4Request) => Ga4Row[] = () => [], public live: (request: Ga4RealtimeRequest) => Ga4Row[] = () => []) {}

  async run(_credentials: unknown, _propertyId: string, requests: readonly Ga4Request[]): Promise<GoogleResult<Ga4Row[][]>> {
    this.requests.push(...requests);
    if (this.failure) return { ok: false, code: this.failure };
    return { ok: true, value: requests.map((request) => this.answer(request)) };
  }

  async realtime(_credentials: unknown, _propertyId: string, request: Ga4RealtimeRequest): Promise<GoogleResult<Ga4Row[]>> {
    this.realtimeRequests.push(request);
    if (this.failure) return { ok: false, code: this.failure };
    return { ok: true, value: this.live(request) };
  }
}

export class ScriptedSearchConsole implements SearchConsoleReports {
  failure: GoogleFailure | null = null;
  constructor(public answer: (dimensions: string[]) => SearchConsoleRow[] = () => []) {}

  async query(_credentials: unknown, _site: string, request: { dimensions: ("query" | "page")[] }): Promise<GoogleResult<SearchConsoleRow[]>> {
    if (this.failure) return { ok: false, code: this.failure };
    return { ok: true, value: this.answer(request.dimensions) };
  }
}

export class FakeGoogleAccess implements GoogleAccess {
  syncedAt: Date[] = [];
  constructor(public ids: GoogleIds | null = { credentials: { clientEmail: "s@p.iam.gserviceaccount.com", privateKey: "k", projectId: "p" }, propertyId: "123", searchConsoleSite: "sc-domain:example.com" }) {}

  async credentials() {
    return this.ids;
  }

  async recordSync(at: Date) {
    this.syncedAt.push(at);
  }
}

const inPeriod = (instant: string, period: Period) => {
  const day = new Date(Date.parse(instant) + 3 * 3_600_000).toISOString().slice(0, 10);
  return day >= period.from && day <= period.to;
};

export class InMemoryAnalyticsContent implements AnalyticsContent {
  articles: PublishedArticleFacts[] = [];
  briefs: BriefFacts[] = [];
  corrections: { at: string; language: AnalyticsLanguage }[] = [];
  searches: { term: string; language: AnalyticsLanguage; at: string; results: number }[] = [];

  async publishedIn(period: Period, language: AnalyticsLanguage | null) {
    return this.articles.filter((article) => inPeriod(article.firstPublishedAt, period) && (!language || article.language === language)).sort((a, b) => b.firstPublishedAt.localeCompare(a.firstPublishedAt));
  }

  async byIds(articleIds: readonly string[]) {
    return this.articles.filter((article) => articleIds.includes(article.articleId));
  }

  async recentArticleIds(since: Date, limit: number) {
    return this.articles
      .filter((article) => Date.parse(article.firstPublishedAt) >= since.getTime())
      .slice(0, limit)
      .map(({ articleId, language, firstPublishedAt }) => ({ articleId, language, firstPublishedAt }));
  }

  async briefsIn(period: Period, language: AnalyticsLanguage | null) {
    return this.briefs.filter((brief) => brief.briefDate >= period.from && brief.briefDate <= period.to && (!language || brief.language === language));
  }

  async correctionsPerMonth(period: Period, language: AnalyticsLanguage | null) {
    const months = new Map<string, number>();
    for (const correction of this.corrections) if (inPeriod(correction.at, period) && (!language || correction.language === language)) months.set(correction.at.slice(0, 7), (months.get(correction.at.slice(0, 7)) ?? 0) + 1);
    return [...months].map(([month, count]) => ({ month, count }));
  }

  async searchTerms(period: Period, language: AnalyticsLanguage | null, limit: number) {
    const matching = this.searches.filter((search) => inPeriod(search.at, period) && (!language || search.language === language));
    const count = (items: typeof matching) => [...items.reduce((map, item) => map.set(item.term, (map.get(item.term) ?? 0) + 1), new Map<string, number>())].map(([term, searches]) => ({ term, searches })).sort((a, b) => b.searches - a.searches).slice(0, limit);
    return { top: count(matching), noResults: count(matching.filter((search) => search.results === 0)) };
  }
}

export class InMemoryFollowerCounts implements FollowerCounts {
  rows: FollowerCountRow[] = [];
  private next = 1;

  async upsert(platform: FollowerPlatform, recordedOn: string, followers: number, recordedBy: string) {
    const same = this.rows.find((r) => r.platform === platform && r.recordedOn === recordedOn);
    if (same) Object.assign(same, { followers, recordedBy });
    else this.rows.push({ id: `00000000-0000-7000-8000-${String(this.next++).padStart(12, "0")}`, platform, recordedOn, followers, recordedBy });
    return { ...this.rows.find((r) => r.platform === platform && r.recordedOn === recordedOn)! };
  }

  async find(id: string) {
    return this.rows.find((r) => r.id === id) ?? null;
  }

  async update(id: string, followers: number) {
    const found = this.rows.find((r) => r.id === id)!;
    found.followers = followers;
    return { ...found };
  }

  async delete(id: string) {
    this.rows = this.rows.filter((r) => r.id !== id);
  }

  async inPeriod(period: Period) {
    return this.rows.filter((r) => r.recordedOn >= period.from && r.recordedOn <= period.to);
  }

  async latestOnOrBefore(day: string) {
    const latest = new Map<string, FollowerCountRow>();
    for (const r of [...this.rows].sort((a, b) => b.recordedOn.localeCompare(a.recordedOn))) if (r.recordedOn <= day && !latest.has(r.platform)) latest.set(r.platform, r);
    return [...latest.values()];
  }

  async newestDay() {
    return this.rows.map((r) => r.recordedOn).sort().at(-1) ?? null;
  }
}

export class InMemoryCrawlerReports implements CrawlerReports {
  rows: CrawlerVisitRow[] = [];

  async perBotDay(period: Period) {
    const sums = new Map<string, Omit<CrawlerVisitRow, "path">>();
    for (const r of this.rows.filter((r) => r.day >= period.from && r.day <= period.to)) {
      const key = `${r.bot}|${r.day}|${r.verified}|${r.refused}`;
      const entry = sums.get(key) ?? { bot: r.bot, botGroup: r.botGroup, day: r.day, verified: r.verified, refused: r.refused, visits: 0 };
      entry.visits += r.visits;
      sums.set(key, entry);
    }
    return [...sums.values()];
  }

  async topPaths(period: Period, limit: number) {
    const sums = new Map<string, number>();
    for (const r of this.rows) if (r.day >= period.from && r.day <= period.to && !r.refused) sums.set(r.path, (sums.get(r.path) ?? 0) + r.visits);
    return [...sums].map(([path, visits]) => ({ path, visits })).sort((a, b) => b.visits - a.visits).slice(0, limit);
  }

  async answerBotPaths(sinceDay: string) {
    return new Set(this.rows.filter((r) => r.day >= sinceDay && r.botGroup === "answer" && !r.refused).map((r) => r.path));
  }
}

/** Everything a report needs, in memory, at a fixed time: 2026-12-18 12:00 in Kuwait. */
export function reportKit(now = new Date("2026-12-18T09:00:00Z")) {
  const clock = new FixedClock(now);
  const access = new FakeGoogleAccess();
  const cache = new InMemoryReportCache();
  const ga4 = new ScriptedGa4Reports();
  const searchConsole = new ScriptedSearchConsole();
  const content = new InMemoryAnalyticsContent();
  const views = new InMemoryArticleViewCounter();
  const followers = new InMemoryFollowerCounts();
  const crawlers = new InMemoryCrawlerReports();
  const referrers = ["chatgpt.com", "perplexity.ai", "claude.ai", "gemini.google.com", "copilot.microsoft.com"];
  const deps: ReportDeps = { clock, google: new CachedGoogleRead(access, cache, clock), ga4, searchConsole, content, views, followers, crawlers, referrers: { list: async () => referrers } };
  return { clock, access, cache, ga4, searchConsole, content, views, followers, crawlers, deps };
}

export const article = (overrides: Partial<PublishedArticleFacts> & { articleId: string }): PublishedArticleFacts => ({
  language: "ar",
  title: `Headline ${overrides.articleId}`,
  slug: `slug-${overrides.articleId}`,
  type: "news",
  section: { slug: "politics", name: "سياسة" },
  storyFile: null,
  firstPublishedAt: "2026-12-10T08:00:00.000Z",
  isBreaking: false,
  ...overrides,
});
