import { describe, expect, it } from "vitest";
import { PermissionDeniedError } from "@/server/platform/errors/application-errors";
import { AnalyticsArticleNotFoundError } from "../../domain/analytics-errors";
import { GetArticleReport, GetCompare, GetContentTable, GetReaderActions, hoursAfter, median } from "../content.use-cases";
import { GetAnalyticsHomeCard, GetOverview } from "../overview.use-cases";
import type { Ga4Request } from "../ports/report-ports";
import { GetBriefReport, GetPublishingActivity } from "../publishing.use-cases";
import { GetAiTraffic, GetCrawlerActivity, GetRealtime, GetSearchReport } from "../search-realtime-ai.use-cases";
import { GetAudience, GetSources, GetTraffic } from "../traffic-audience.use-cases";
import { articleIdOf } from "../report-kit";
import { actor, article, reportKit, row } from "./fakes/report-fakes";

const analyst = actor(["analytics"]);
const q = { range: "28d", compare: "previous", language: "all" } as const;
const A = "0193f000-0000-7000-8000-00000000000a";
const B = "0193f000-0000-7000-8000-00000000000b";
const key = (request: Ga4Request) => request.dimensions.join(",");
// 28d ending yesterday: 2026-11-20 … 2026-12-17; previous: 2026-10-23 … 2026-11-19.
const isNow = (request: Ga4Request) => request.period.from === "2026-11-20";

describe("articleIdOf", () => {
  it("reads only article ids GA can hold for real articles", () => {
    expect(articleIdOf(`a_${A}`)).toBe(A);
    expect(articleIdOf("a_e2e-0")).toBeNull();
    expect(articleIdOf(`f_${A}`)).toBeNull();
  });
});

describe("GetOverview (A-STATS-01)", () => {
  function overviewKit() {
    const k = reportKit();
    k.ga4.answer = (request) => {
      const now = isNow(request);
      switch (key(request)) {
        case "":
          return [row([], now ? 1200 : 1000, now ? 5000 : 4000, now ? 120_000 : 90_000)];
        case "date":
          return [row(["20261121"], 50, 200), row(["20261120"], 40, 150)];
        case "isoYearIsoWeek":
          return now ? [row(["202648"], 300), row(["202649"], 500)] : [row(["202644"], 300)];
        case "customEvent:content_id":
          return [row(["a_" + A], 900), row(["f_1"], 50), row(["a_" + B], 300)];
        case "sessionSource,sessionMedium,sessionCampaignName":
          return now ? [row(["whatsapp", "social", "brief"], 700), row(["google", "organic", "(not set)"], 300)] : [row(["whatsapp", "social", "brief"], 400), row(["google", "organic", "(not set)"], 350)];
        case "customEvent:site_language":
          return [row(["ar"], 3500), row(["en"], 1500), row(["(not set)"], 3)];
        default:
          return [];
      }
    };
    k.content.articles = [article({ articleId: A, firstPublishedAt: "2026-12-01T08:00:00Z" }), article({ articleId: A, language: "en", title: "English A", firstPublishedAt: "2026-12-01T09:00:00Z" }), article({ articleId: B, firstPublishedAt: "2026-11-01T08:00:00Z" })];
    return k;
  }

  it("needs analytics", async () => {
    await expect(new GetOverview(reportKit().deps).execute(actor(["draft"]), q)).rejects.toBeInstanceOf(PermissionDeniedError);
  });

  it("merges Google's numbers with the platform's", async () => {
    const k = overviewKit();
    await k.views.add(A, "ar", "2026-12-02");
    await k.followers.upsert("whatsapp_ar", "2026-12-10", 15_000, "u1");
    await k.followers.upsert("whatsapp_en", "2026-12-10", 5_000, "u1");
    await k.followers.upsert("whatsapp_ar", "2026-11-10", 10_000, "u1");
    const { data, sources } = await new GetOverview(k.deps).execute(analyst, q);
    expect(sources.map((source) => `${source.kind}:${source.status}`)).toEqual(["ga4:ok", "platform:ok", "manual:ok"]);
    expect(data).toMatchObject({
      summary: { kind: "up", metric: "views", topGroup: "whatsapp" },
      users: { value: 1200, previous: 1000, change: 0.2 },
      views: { value: 5000, previous: 4000, trend: [150, 200] },
      engagementSeconds: { value: 100, previous: 90 },
      weeklyReturning: { value: 400, previous: 300 },
      whatsappFollowers: { value: 20_000, previous: 10_000, change: 1 },
      articlesPublished: { value: 2, previous: 1 },
      platformViews: { value: 1 },
      usersOverTime: [
        { bucket: "2026-11-20", users: 40, views: 150 },
        { bucket: "2026-11-21", users: 50, views: 200 },
      ],
      topArticles: [
        { articleId: A, language: "ar", views: 900 },
        { articleId: B, views: 300 },
      ],
      topSources: [
        { group: "whatsapp", users: 700 },
        { group: "google_search", users: 300 },
      ],
      languages: [
        { language: "ar", views: 3500 },
        { language: "en", views: 1500 },
      ],
    });
  });

  it("filters GA4 by the site language and shows platform numbers when Google isn't connected", async () => {
    const k = overviewKit();
    await new GetOverview(k.deps).execute(analyst, { ...q, language: "en" });
    expect(k.ga4.requests.every((request) => request.filters?.some((filter) => filter.field === "customEvent:site_language" && filter.value === "en"))).toBe(true);
    k.access.ids = null;
    const { data, sources } = await new GetOverview(k.deps).execute(analyst, { ...q, language: "en" });
    expect(sources[0]).toMatchObject({ kind: "ga4", status: "not_connected" });
    expect(data).toMatchObject({ users: null, summary: null, articlesPublished: { value: 1 }, whatsappFollowers: null });
  });

  it("feeds the home card from the 7-day overview, and the reminder to people with followers", async () => {
    const k = overviewKit();
    const card = new GetAnalyticsHomeCard(new GetOverview(k.deps), k.deps);
    expect((await card.execute(actor(["analytics", "followers"]))).data).toEqual({ users: 1000, views: 4000, weeklyReturning: 300, followerReminderDue: true });
    expect((await card.execute(actor(["followers"]))).data).toEqual({ users: null, views: null, weeklyReturning: null, followerReminderDue: true });
    expect((await card.execute(analyst)).data?.followerReminderDue).toBeNull();
    await expect(card.execute(actor(["draft"]))).rejects.toBeInstanceOf(PermissionDeniedError);
  });
});

describe("traffic, sources and audience (A-STATS-02/03/04)", () => {
  it("draws users over time with the period before and publishing markers", async () => {
    const k = reportKit();
    k.ga4.answer = (request) => (isNow(request) ? [row(["20261121"], 5, 9), row(["20261120"], 3, 4)] : [row(["20261023"], 1, 2)]);
    k.content.articles = [article({ articleId: A, isBreaking: true, firstPublishedAt: "2026-12-01T08:00:00Z" })];
    k.content.briefs = [{ language: "ar", briefDate: "2026-12-02", publishedAt: "2026-12-02T03:00:00Z", items: [{ position: 1, headline: "Brief line" }] }];
    await k.views.add(A, "ar", "2026-12-01");
    const { data } = await new GetTraffic(k.deps).execute(analyst, q);
    expect(data).toMatchObject({ granularity: "day", series: [{ bucket: "2026-11-20" }, { bucket: "2026-11-21" }], previous: [{ bucket: "2026-10-23", users: 1 }] });
    expect(data?.markers.map((marker) => [marker.kind, marker.views])).toEqual([
      ["breaking", 1],
      ["brief", null],
    ]);
    expect(k.ga4.requests[0]?.dimensions).toEqual(["date"]);
    await new GetTraffic(k.deps).execute(analyst, { ...q, range: "today" });
    expect(k.ga4.requests.at(-1)?.dimensions).toEqual(["dateHour"]);
  });

  it("groups sources (§2.5) over time, with WhatsApp campaigns and referrers", async () => {
    const k = reportKit();
    k.ga4.answer = (request) =>
      ({
        "sessionSource,sessionMedium,sessionCampaignName": [row(["chatgpt.com", "referral", "(not set)"], 10, 12), row(["t.co", "referral", "(not set)"], 5, 6)],
        "date,sessionSource,sessionMedium,sessionCampaignName": [row(["20261120", "chatgpt.com", "referral", ""], 4), row(["20261120", "perplexity.ai", "referral", ""], 1)],
        sessionCampaignName: [row(["brief"], 30, 50)],
        sessionSource: [row(["alqabas.com"], 7)],
      })[key(request)] ?? [];
    const { data } = await new GetSources(k.deps).execute(analyst, q);
    expect(data).toEqual({
      groups: [
        { group: "ai_assistants", users: 10, sessions: 12 },
        { group: "x", users: 5, sessions: 6 },
      ],
      overTime: [{ bucket: "2026-11-20", group: "ai_assistants", users: 5 }],
      campaigns: [{ campaign: "brief", clicks: 30, views: 50 }],
      referrers: [{ source: "alqabas.com", users: 7 }],
    });
  });

  it("describes the audience, Kuwait cities and reading hours", async () => {
    const k = reportKit();
    k.ga4.answer = (request) =>
      ({
        country: [row(["Kuwait"], 80), row(["Egypt"], 20)],
        city: [row(["Kuwait City"], 50)],
        deviceCategory: [row(["mobile"], 90)],
        operatingSystem: [row(["iOS"], 60)],
        "date,newVsReturning": [row(["20261120", "new"], 3), row(["20261120", "returning"], 7)],
        "customEvent:site_language": [row(["ar"], 70), row(["xx"], 1)],
        language: [row(["Arabic"], 70)],
        "dayOfWeek,hour": [row(["0", "21"], 1240)],
      })[key(request)] ?? [];
    const { data } = await new GetAudience(k.deps).execute(analyst, q);
    expect(data).toMatchObject({
      countries: [{ key: "Kuwait", users: 80 }, { key: "Egypt" }],
      kuwaitCities: [{ key: "Kuwait City" }],
      newVsReturning: [{ bucket: "2026-11-20", new: 3, returning: 7 }],
      siteLanguages: [{ language: "ar", users: 70 }],
      heatmap: [{ day: 0, hour: 21, users: 1240 }],
    });
    k.ga4.failure = "unavailable";
    expect((await new GetAudience(k.deps).execute(analyst, { ...q, range: "7d" })).data).toBeNull();
  });
});

describe("content, article report, compare, reader actions (A-STATS-06/07/08/13)", () => {
  function contentKit() {
    const k = reportKit();
    k.content.articles = [
      article({ articleId: A, firstPublishedAt: "2026-12-01T08:00:00Z", storyFile: { slug: "gulf", name: "الخليج" } }),
      article({ articleId: B, firstPublishedAt: "2026-12-02T08:00:00Z", section: { slug: "economy", name: "اقتصاد" }, type: "analysis" }),
    ];
    k.ga4.answer = (request) => {
      if (key(request) === "customEvent:content_id,customEvent:site_language") return [row([`a_${A}`, "ar"], 100, 50, 5000), row([`a_${B}`, "ar"], 300, 100, 3000)];
      const event = request.filters?.find((filter) => filter.field === "eventName")?.value;
      if (event === "scroll_depth") return [row([`a_${A}`], 20)];
      if (event === "share_click") return [row([`a_${B}`], 4)];
      return [];
    };
    return k;
  }

  it("lists every article with its numbers, filtered, sorted and paged", async () => {
    const k = contentKit();
    await k.views.add(A, "ar", "2026-12-01");
    const table = new GetContentTable(k.deps);
    const all = await table.execute(analyst, { ...q, sort: "views", direction: "desc", page: 1 });
    expect(all.data?.rows.map((r) => [r.articleId, r.views, r.engagementSeconds, r.reached75, r.shares, r.platformViews])).toEqual([
      [B, 300, 30, 0, 4, 0],
      [A, 100, 100, 20, 0, 1],
    ]);
    expect(all.data?.filters).toEqual({ sections: [{ slug: "economy", name: "اقتصاد" }, { slug: "politics", name: "سياسة" }], types: ["analysis", "news"], storyFiles: [{ slug: "gulf", name: "الخليج" }] });
    expect((await table.execute(analyst, { ...q, sort: "publishedAt", direction: "asc", page: 1 })).data?.rows.map((r) => r.articleId)).toEqual([A, B]);
    expect((await table.execute(analyst, { ...q, section: "economy", sort: "views", direction: "desc", page: 1 })).data?.rows.map((r) => r.articleId)).toEqual([B]);
    expect((await table.execute(analyst, { ...q, storyFile: "gulf", type: "news", sort: "views", direction: "desc", page: 1 })).data?.total).toBe(1);
    expect((await table.execute(analyst, { ...q, sort: "views", direction: "desc", page: 2 })).data?.rows).toEqual([]);
    k.access.ids = null;
    const offline = await table.execute(analyst, { ...q, sort: "views", direction: "desc", page: 1 });
    expect(offline.data?.rows.every((r) => r.views === null && r.shares === null)).toBe(true);
  });

  it("reports one article against the median of recent articles", async () => {
    const k = contentKit();
    k.ga4.answer = (request) => {
      if (request.inList) return [row([`a_${A}`, "2026120111"], 40), row([`a_${B}`, "2026120211"], 20)];
      if (key(request) === "dateHour") return [row(["2026120111"], 40), row(["2026120112"], 10)];
      if (key(request) === "" && request.filters) return [row([], 140, 60, 6000)];
      if (key(request) === "") return [row([], 1000, 50_000)];
      if (key(request) === "customEvent:percent") return [row(["25"], 50), row(["75"], 20)];
      if (key(request) === "customEvent:channel") return [row(["whatsapp"], 3), row(["x"], 5)];
      if (key(request) === "customEvent:site_language") return [row(["ar"], 140, 60, 6000)];
      if (key(request) === "sessionSource,sessionMedium,sessionCampaignName") return [row(["whatsapp", "social", "x"], 30)];
      if (key(request) === "date") return [row(["20261201"], 140)];
      return [];
    };
    const report = new GetArticleReport(k.deps);
    await expect(report.execute(analyst, "0193f000-0000-7000-8000-0000000000ff", q)).rejects.toBeInstanceOf(AnalyticsArticleNotFoundError);
    const { data } = await report.execute(analyst, A, q);
    expect(data).toMatchObject({ views: 140, users: 60, engagementSeconds: 100, siteEngagementSeconds: 50, daily: [{ bucket: "2026-12-01", views: 140 }], sources: [{ group: "whatsapp", users: 30 }] });
    expect(data?.curve?.slice(0, 2)).toEqual([
      { hour: 0, views: 40, median: 30 },
      { hour: 1, views: 10, median: 0 },
    ]);
    expect(data?.scroll).toEqual([
      { percent: 25, readers: 50 },
      { percent: 50, readers: 0 },
      { percent: 75, readers: 20 },
      { percent: 100, readers: 0 },
    ]);
    expect(data?.shares[0]).toEqual({ channel: "x", count: 5 });
    k.access.ids = null;
    expect((await report.execute(analyst, A, q)).data).toMatchObject({ views: null, curve: null, platformViews: [] });
  });

  it("works out hours after publishing in Kuwait time, and medians", () => {
    expect(hoursAfter("2026120111", "2026-12-01T08:00:00Z")).toBe(0);
    expect(hoursAfter("2026120114", "2026-12-01T08:30:00Z")).toBe(2);
    expect([median([]), median([3, 1, 2]), median([4, 1, 2, 3])]).toEqual([0, 2, 2.5]);
  });

  it("compares sections, types and story files", async () => {
    const k = contentKit();
    k.ga4.answer = (request) => ({ "customEvent:section": [row(["politics"], 500), row(["(not set)"], 9)], "customEvent:content_type": [row(["analysis"], 70)], "customEvent:story_file": [] })[key(request)] ?? [];
    const { data } = await new GetCompare(k.deps).execute(analyst, q);
    expect(data?.sections).toEqual([
      { key: "politics", label: "سياسة", views: 500, articles: 1 },
      { key: "economy", label: "اقتصاد", views: 0, articles: 1 },
    ]);
    expect(data?.types[0]).toEqual({ key: "analysis", label: "analysis", views: 70, articles: 1 });
    expect(data?.storyFiles).toEqual([{ key: "gulf", label: "الخليج", views: 0, articles: 1 }]);
  });

  it("counts reader actions and the funnel", async () => {
    const k = reportKit();
    k.ga4.answer = (request) => {
      if (key(request) === "eventName") return isNow(request) ? [row(["whatsapp_join_click"], 12), row(["share_click"], 30)] : [row(["share_click"], 20)];
      if (key(request) === "date,eventName") return [row(["20261120", "share_click"], 3), row(["20261120", "whatsapp_join_click"], 1)];
      if (key(request) === "eventName,customEvent:percent") return [row(["page_view", "(not set)"], 1000), row(["scroll_depth", "75"], 300), row(["scroll_depth", "25"], 600)];
      return [];
    };
    const { data } = await new GetReaderActions(k.deps).execute(analyst, q);
    expect(data).toEqual({
      totals: [
        { event: "whatsapp_join_click", count: 12, previous: 0 },
        { event: "share_click", count: 30, previous: 20 },
      ],
      overTime: [{ bucket: "2026-11-20", whatsappJoins: 1, shares: 3 }],
      funnel: { viewed: 1000, reached75: 300, acted: 42 },
    });
  });
});

describe("publishing, brief, search, real-time, AI and crawlers", () => {
  it("counts publishing by day, type and language; briefs; translation time; corrections", async () => {
    const k = reportKit();
    k.content.articles = [
      article({ articleId: A, firstPublishedAt: "2026-12-01T08:00:00Z" }),
      article({ articleId: A, language: "en", firstPublishedAt: "2026-12-01T11:00:00Z" }),
      article({ articleId: B, type: "analysis", firstPublishedAt: "2026-12-01T22:00:00Z" }),
    ];
    k.content.briefs = [
      { language: "ar", briefDate: "2026-12-01", publishedAt: "2026-12-01T03:00:00Z", items: [] },
      { language: "en", briefDate: "2026-12-01", publishedAt: null, items: [] },
    ];
    k.content.corrections = [{ at: "2026-12-05T10:00:00Z", language: "ar" }];
    const { data } = await new GetPublishingActivity(k.deps).execute(analyst, q);
    expect(data).toMatchObject({
      bucketSize: "day",
      perBucket: [
        { bucket: "2026-12-01", type: "news", language: "ar", count: 1 },
        { bucket: "2026-12-01", type: "news", language: "en", count: 1 },
        { bucket: "2026-12-02", type: "analysis", language: "ar", count: 1 },
      ],
      briefDays: [
        { language: "ar", published: 1, days: 28 },
        { language: "en", published: 0, days: 28 },
      ],
      translationHours: 3,
      corrections: [{ month: "2026-12", count: 1 }],
    });
    const yearly = await new GetPublishingActivity(k.deps).execute(analyst, { ...q, range: "12m" });
    expect(yearly.data?.perBucket[0]?.bucket).toBe("2026-11-30");
  });

  it("puts views on each brief and names the clicked lines", async () => {
    const k = reportKit();
    k.content.briefs = [{ language: "ar", briefDate: "2026-12-01", publishedAt: "2026-12-01T03:00:00Z", items: [{ position: 2, headline: "Second line" }] }];
    k.ga4.answer = (request) => (key(request) === "pagePath" ? [row(["/ar/brief/2026-12-01"], 80), row(["/ar/brief"], 5)] : [row(["2026-12-01", "2"], 9)]);
    const { data } = await new GetBriefReport(k.deps).execute(analyst, q);
    expect(data).toEqual({ briefs: [{ language: "ar", briefDate: "2026-12-01", views: 80, items: 1 }], itemClicks: [{ briefDate: "2026-12-01", position: 2, headline: "Second line", clicks: 9 }] });
  });

  it("reports site search and Google queries, with low-CTR pages", async () => {
    const k = reportKit();
    k.content.searches = [
      { term: "الكويت", language: "ar", at: "2026-12-01T10:00:00Z", results: 4 },
      { term: "عيد", language: "ar", at: "2026-12-01T10:00:00Z", results: 0 },
    ];
    k.searchConsole.answer = (dimensions) =>
      dimensions.length === 2
        ? [
            { keys: ["kuwait news", "https://example.com/en/articles/a"], clicks: 10, impressions: 100, ctr: 0.1, position: 3 },
            { keys: ["kuwait news", "https://example.com/en/articles/b"], clicks: 10, impressions: 100, ctr: 0.1, position: 5 },
          ]
        : [
            { keys: ["https://example.com/en/articles/a"], clicks: 100, impressions: 1000, ctr: 0.1, position: 3 },
            { keys: ["https://example.com/en/articles/b"], clicks: 1, impressions: 500, ctr: 0.002, position: 9 },
          ];
    const { data } = await new GetSearchReport(k.deps).execute(analyst, q);
    expect(data?.site.noResults).toEqual([{ term: "عيد", searches: 1 }]);
    expect(data?.google?.queries).toEqual([{ query: "kuwait news", language: "en", clicks: 20, impressions: 200, ctr: 0.1, position: 4 }]);
    expect(data?.google?.lowCtr.map((page) => page.page)).toEqual(["https://example.com/en/articles/b"]);
    expect((await new GetSearchReport(k.deps).execute(analyst, { ...q, language: "ar" })).data?.google?.queries).toEqual([]);
    k.searchConsole.failure = "no_access";
    expect((await new GetSearchReport(k.deps).execute(analyst, { ...q, range: "7d" })).sources[1]?.status).toBe("failing");
  });

  it("shows readers right now, with today's sources from the standard report", async () => {
    const k = reportKit();
    k.ga4.live = (request) => ({ "": [row([], 42)], minutesAgo: [row(["0"], 5), row(["03"], 2)], unifiedScreenName: [row(["Headline"], 9)], country: [row(["Kuwait"], 40)], deviceCategory: [row(["mobile"], 38)] })[request.dimensions.join(",")] ?? [];
    k.ga4.answer = () => [row(["whatsapp", "social", "x"], 30)];
    const { data } = await new GetRealtime(k.deps).execute(analyst, "all");
    expect(data).toMatchObject({ activeUsers: 42, pages: [{ title: "Headline", views: 9 }], countries: [{ key: "Kuwait" }], todaySources: [{ group: "whatsapp", users: 30 }] });
    expect(data?.perMinute.slice(0, 4).map((minute) => minute.users)).toEqual([5, 0, 0, 2]);
    k.ga4.failure = "unavailable";
    k.cache.rows.clear();
    expect((await new GetRealtime(k.deps).execute(analyst, "all")).data).toBeNull();
  });

  it("separates the AI assistants and their landing pages", async () => {
    const k = reportKit();
    k.ga4.answer = (request) =>
      ({
        "sessionSource,sessionMedium": [row(["chatgpt.com", "referral"], 30), row(["perplexity.ai", "referral"], 10), row(["google", "organic"], 160)],
        "date,sessionSource": [row(["20261120", "chatgpt.com"], 3), row(["20261120", "google"], 9)],
        "landingPage,sessionSource": [row(["/ar/articles/a", "chatgpt.com"], 20), row(["/ar/articles/b", "google"], 50)],
      })[key(request)] ?? [];
    const { data } = await new GetAiTraffic(k.deps).execute(analyst, q);
    expect(data).toEqual({
      assistants: [
        { assistant: "chatgpt", users: 30 },
        { assistant: "perplexity", users: 10 },
      ],
      overTime: [{ bucket: "2026-11-20", assistant: "chatgpt", users: 3 }],
      aiUsers: 40,
      share: 0.2,
      landingPages: [{ path: "/ar/articles/a", users: 20 }],
    });
  });

  it("counts crawler visits and finds new articles no answer bot has read", async () => {
    const k = reportKit();
    k.crawlers.rows = [
      { bot: "OAI-SearchBot", botGroup: "answer", day: "2026-12-10", path: `/ar/articles/slug-${A}`, verified: true, refused: false, visits: 3 },
      { bot: "GPTBot", botGroup: "training", day: "2026-12-10", path: "/ar", verified: false, refused: true, visits: 2 },
    ];
    k.content.articles = [article({ articleId: A, firstPublishedAt: "2026-12-09T08:00:00Z" }), article({ articleId: B, firstPublishedAt: "2026-12-09T08:00:00Z" }), article({ articleId: "c", firstPublishedAt: "2026-12-17T20:00:00Z" })];
    const { data } = await new GetCrawlerActivity(k.deps).execute(analyst, q);
    expect(data?.bots).toEqual([
      { bot: "OAI-SearchBot", group: "answer", visits: 3, verified: 3, refused: 0 },
      { bot: "GPTBot", group: "training", visits: 2, verified: 0, refused: 2 },
    ]);
    expect(data?.perDay).toEqual([
      { day: "2026-12-10", group: "answer", visits: 3 },
      { day: "2026-12-10", group: "training", visits: 2 },
    ]);
    expect(data?.paths).toEqual([{ path: `/ar/articles/slug-${A}`, visits: 3 }]);
    expect(data?.unvisited.map((entry) => entry.articleId)).toEqual([B]);
  });
});
