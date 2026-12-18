import { FixedClock } from "@/server/platform/clock/fixed-clock";
import { ArticleViewsFromCounter, ListMostRead, RecordArticleView } from "../article-views.use-cases";
import { PurgeAnalyticsData, RefreshCrawlerIpRanges } from "../analytics-jobs.use-cases";
import { DecideCrawlerAccess, RecordCrawlerVisit, crawlerRangesKey } from "../crawler-access.use-cases";
import {
  FixedCrawlerPolicy,
  InMemoryArticleViewCounter,
  InMemoryCrawlerVisits,
  InMemoryPublishedArticles,
  InMemoryReportCache,
  ScriptedCrawlerIpRangeSource,
} from "./fakes/in-memory-analytics";

// 2026-12-18 22:30 in Kuwait.
const NOW = new Date("2026-12-18T19:30:00Z");
const BROWSER = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1";
const A = "0193f000-0000-7000-8000-00000000000a";
const B = "0193f000-0000-7000-8000-00000000000b";

function viewsKit() {
  const counter = new InMemoryArticleViewCounter();
  const published = new InMemoryPublishedArticles(new Set([`${A}|ar`, `${B}|ar`, `${B}|en`]));
  const clock = new FixedClock(NOW);
  return { counter, record: new RecordArticleView(counter, published, clock), views: new ArticleViewsFromCounter(counter, clock), mostRead: new ListMostRead(counter, clock) };
}

describe("platform view counter (T-DATA-01, spec 11 §2.3)", () => {
  it("counts a reader's view on today's Kuwait day", async () => {
    const kit = viewsKit();
    expect(await kit.record.execute({ articleId: A, language: "ar", userAgent: BROWSER, hasStaffCookie: false })).toBe("counted");
    expect(await kit.record.execute({ articleId: A, language: "ar", userAgent: BROWSER, hasStaffCookie: false })).toBe("counted");
    expect(kit.counter.rows.get(`${A}|ar|2026-12-18`)).toBe(2);
  });

  it("skips bots, staff browsers and articles not published in that language", async () => {
    const kit = viewsKit();
    const skipped = [
      { articleId: A, language: "ar" as const, userAgent: "Mozilla/5.0 (compatible; GPTBot/1.1)", hasStaffCookie: false },
      { articleId: A, language: "ar" as const, userAgent: null, hasStaffCookie: false },
      { articleId: A, language: "ar" as const, userAgent: BROWSER, hasStaffCookie: true },
      { articleId: A, language: "en" as const, userAgent: BROWSER, hasStaffCookie: false },
    ];
    for (const input of skipped) expect(await kit.record.execute(input)).toBe("skipped");
    expect(kit.counter.rows.size).toBe(0);
  });

  it("sums the last 7 days for the articles list, both languages", async () => {
    const kit = viewsKit();
    await kit.counter.add(B, "ar", "2026-12-18");
    await kit.counter.add(B, "en", "2026-12-12");
    await kit.counter.add(B, "ar", "2026-12-11");
    await kit.counter.add(A, "ar", "2026-12-15");
    expect(await kit.views.lastSevenDays([B])).toEqual(new Map([[B, 2]]));
    expect(await kit.views.lastSevenDays([])).toEqual(new Map());
  });

  it("lists the most read in one language, most views first", async () => {
    const kit = viewsKit();
    for (let i = 0; i < 3; i++) await kit.counter.add(B, "ar", "2026-12-17");
    await kit.counter.add(A, "ar", "2026-12-18");
    for (let i = 0; i < 5; i++) await kit.counter.add(A, "en", "2026-12-18");
    expect(await kit.mostRead.execute({ language: "ar" })).toEqual([B, A]);
    expect(await kit.mostRead.execute({ language: "ar", limit: 1 })).toEqual([B]);
  });
});

function crawlerKit() {
  const visits = new InMemoryCrawlerVisits();
  const cache = new InMemoryReportCache();
  const clock = new FixedClock(NOW);
  const policy = new FixedCrawlerPolicy({ bots: { GPTBot: false, "OAI-SearchBot": true }, extraRules: [{ userAgent: "Bytespider", allow: false }] });
  return { visits, cache, clock, decide: new DecideCrawlerAccess(policy), record: new RecordCrawlerVisit(visits, cache, clock) };
}

describe("AI crawler visits (A-STATS-17, spec 11 §2.4)", () => {
  it("decides: readers and unknown agents are not crawlers; refused bots are refused", async () => {
    const kit = crawlerKit();
    expect(await kit.decide.execute(BROWSER)).toBeNull();
    expect(await kit.decide.execute(null)).toBeNull();
    expect(await kit.decide.execute("Mozilla/5.0 (compatible; Googlebot/2.1)")).toBeNull();
    expect(await kit.decide.execute("Mozilla/5.0 (compatible; GPTBot/1.1)")).toEqual({ bot: "GPTBot", group: "training", refused: true });
    expect(await kit.decide.execute("OAI-SearchBot/1.0")).toEqual({ bot: "OAI-SearchBot", group: "answer", refused: false });
    expect(await kit.decide.execute("Bytespider")).toEqual({ bot: "Bytespider", group: "other", refused: true });
  });

  it("counts verified visits when the IP is in the company's list, unverified otherwise", async () => {
    const kit = crawlerKit();
    await kit.cache.put(crawlerRangesKey("openai-searchbot"), "crawler-ip-ranges", ["20.42.10.176/28"], NOW);
    const decision = { bot: "OAI-SearchBot", group: "answer" as const, refused: false };
    await kit.record.execute({ decision, ip: "20.42.10.180", path: "/ar/articles/x?utm=1" });
    await kit.record.execute({ decision, ip: "20.42.10.180", path: "/ar/articles/x" });
    await kit.record.execute({ decision, ip: "203.0.113.5", path: "/ar/articles/x" });
    await kit.record.execute({ decision, ip: null, path: "/ar/articles/x" });
    await kit.record.execute({ decision: { bot: "ClaudeBot", group: "training", refused: true }, ip: "20.42.10.180", path: "/en" });
    expect(kit.visits.rows).toEqual([
      { bot: "OAI-SearchBot", botGroup: "answer", day: "2026-12-18", path: "/ar/articles/x", verified: true, refused: false, visits: 2 },
      { bot: "OAI-SearchBot", botGroup: "answer", day: "2026-12-18", path: "/ar/articles/x", verified: false, refused: false, visits: 2 },
      { bot: "ClaudeBot", botGroup: "training", day: "2026-12-18", path: "/en", verified: false, refused: true, visits: 1 },
    ]);
  });

  it("treats a missing or broken list as unverified", async () => {
    const kit = crawlerKit();
    await kit.cache.put(crawlerRangesKey("bingbot"), "crawler-ip-ranges", { not: "a list" }, NOW);
    await kit.record.execute({ decision: { bot: "Bingbot", group: "answer", refused: false }, ip: "157.55.39.1", path: "/ar" });
    await kit.record.execute({ decision: { bot: "Applebot", group: "answer", refused: false }, ip: "17.0.0.1", path: "/ar" });
    expect(kit.visits.rows.every((row) => !row.verified)).toBe(true);
  });
});

describe("analytics jobs (spec 11 §7)", () => {
  it("refreshes the address lists and keeps the old list of a company that failed", async () => {
    const kit = crawlerKit();
    await kit.cache.put(crawlerRangesKey("bingbot"), "crawler-ip-ranges", ["157.55.39.0/24"], new Date("2026-12-01T00:00:00Z"));
    const source = new ScriptedCrawlerIpRangeSource({ "openai-searchbot": ["20.42.10.176/28"], "perplexity-bot": [] });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    expect(await new RefreshCrawlerIpRanges(source, kit.cache, kit.clock).execute()).toEqual({ refreshed: 1, failed: 6 });
    warn.mockRestore();
    expect((await kit.cache.get(crawlerRangesKey("openai-searchbot")))?.payload).toEqual(["20.42.10.176/28"]);
    expect((await kit.cache.get(crawlerRangesKey("bingbot")))?.payload).toEqual(["157.55.39.0/24"]);
  });

  it("purges cached answers after 30 days (not the address lists) and crawler visits after 13 months", async () => {
    const kit = crawlerKit();
    await kit.cache.put("ga4:old", "overview", {}, new Date("2026-11-01T00:00:00Z"));
    await kit.cache.put("ga4:new", "overview", {}, new Date("2026-12-10T00:00:00Z"));
    await kit.cache.put(crawlerRangesKey("bingbot"), "crawler-ip-ranges", [], new Date("2025-01-01T00:00:00Z"));
    await kit.visits.add({ bot: "GPTBot", botGroup: "training", day: "2025-11-01", path: "/ar", verified: false, refused: true });
    await kit.visits.add({ bot: "GPTBot", botGroup: "training", day: "2026-12-01", path: "/ar", verified: false, refused: true });
    expect(await new PurgeAnalyticsData(kit.cache, kit.visits, kit.clock).execute()).toEqual({ reportCache: 1, crawlerVisits: 1 });
    expect([...kit.cache.rows.keys()]).toEqual(["ga4:new", crawlerRangesKey("bingbot")]);
  });
});
