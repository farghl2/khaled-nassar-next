import { describe, expect, it } from "vitest";
import { FixedClock } from "@/server/platform/clock/fixed-clock";
import { MovableClock, SequentialIds } from "@/server/platform/testing/fakes";
import { NORMALIZER_VERSION } from "../../domain/normalize-for-search";
import { SearchTermTooShortError } from "../../domain/search-term";
import { IndexSearchDocument } from "../index-search-document.use-case";
import { PurgeOldSearchQueries, RecordSearch } from "../record-search.use-case";
import { ReindexSearch } from "../reindex-search.use-case";
import { SearchContent } from "../search-content.use-case";
import { nextWatermark, SYNC_BATCH, SyncSearchIndex } from "../sync-search-index.use-case";
import { FixedHitImages, FixedSectionNames, InMemorySearchIndex, item, RecordingSearchLog, StubContentSource } from "./fakes/in-memory-search";

const now = new Date("2026-12-18T10:00:00Z");

function kit() {
  const articles = new StubContentSource("article");
  const files = new StubContentSource("story_file");
  const index = new InMemorySearchIndex();
  const indexer = new IndexSearchDocument([articles, files], index, new SequentialIds());
  const clock = new MovableClock(now);
  return { articles, files, index, indexer, clock, sync: new SyncSearchIndex([articles, files], index, indexer, clock) };
}

describe("IndexSearchDocument (spec 09 §4)", () => {
  it("stores the item as written, with normalised text and the normaliser version", async () => {
    const { articles, index, indexer } = kit();
    const article = item({ title: "الإسكان في ٢٠٢٦", tagNames: ["الكويت"], bodyText: "والمواطنين" });
    articles.publish(article);
    expect(await indexer.execute({ kind: "article", sourceId: article.sourceId, language: "ar" })).toBe("indexed");
    const [stored] = [...index.documents.values()];
    expect(stored).toMatchObject({ title: "الإسكان في ٢٠٢٦", normalizerVersion: NORMALIZER_VERSION, normalized: { title: "اسكان في 2026", tags: "كويت", body: "مواطنين" } });
  });

  it("removes the document when the source no longer shows the item", async () => {
    const { articles, index, indexer } = kit();
    const article = item();
    articles.publish(article);
    await indexer.execute({ kind: "article", sourceId: article.sourceId, language: "ar" });
    articles.hide(article.sourceId, now);
    expect(await indexer.execute({ kind: "article", sourceId: article.sourceId, language: "ar" })).toBe("removed");
    expect(index.documents.size).toBe(0);
  });
});

describe("SyncSearchIndex (spec 09 §2.12)", () => {
  it("indexes what changed since the watermark in both languages, and moves the watermark", async () => {
    const { articles, files, index, sync } = kit();
    const ar = item({ updatedAt: new Date("2026-12-18T09:00:00Z") });
    articles.publish(ar);
    articles.publish({ ...ar, language: "en", path: "/en/articles/x" });
    files.publish(item({ updatedAt: new Date("2026-12-18T09:30:00Z") }));
    expect(await sync.execute()).toEqual({ article: { indexed: 2, removed: 0, failed: 0 }, story_file: { indexed: 1, removed: 1, failed: 0 } });
    expect(await index.watermark("article")).toEqual(new Date("2026-12-18T09:00:00Z"));
    expect(await sync.execute()).toEqual({ article: { indexed: 0, removed: 0, failed: 0 }, story_file: { indexed: 0, removed: 0, failed: 0 } });
  });

  it("removes an unpublished item on the next run", async () => {
    const { articles, index, sync } = kit();
    const article = item({ updatedAt: new Date("2026-12-18T09:00:00Z") });
    articles.publish(article);
    await sync.execute();
    articles.hide(article.sourceId, new Date("2026-12-18T09:05:00Z"));
    await sync.execute();
    expect(index.documents.size).toBe(0);
  });

  it("keeps the watermark before a failed item, so the next run retries it", async () => {
    const { articles, index, sync } = kit();
    const first = item({ updatedAt: new Date("2026-12-18T09:00:00Z") });
    const broken = item({ updatedAt: new Date("2026-12-18T09:01:00Z") });
    articles.publish(first);
    articles.publish(broken);
    articles.failOn = broken.sourceId;
    expect((await sync.execute()).article).toEqual({ indexed: 1, removed: 1, failed: 1 });
    expect(await index.watermark("article")).toEqual(new Date("2026-12-18T09:00:00Z"));
    articles.failOn = null;
    await sync.execute();
    expect(await index.watermark("article")).toEqual(new Date("2026-12-18T09:01:00Z"));
  });

  it("never skips items that changed at the same instant as the end of a full batch", () => {
    const t = (minute: number) => new Date(Date.UTC(2026, 11, 18, 9, minute));
    expect(nextWatermark(t(0), [t(1), t(2), t(3)], null, null)).toEqual(t(3));
    expect(nextWatermark(t(0), [t(1), t(2), t(2)], null, t(2))).toEqual(t(1));
    expect(nextWatermark(t(0), [t(2), t(2)], null, t(2))).toEqual(t(2));
    expect(nextWatermark(t(0), [t(1)], t(2), null)).toEqual(t(1));
    expect(nextWatermark(t(0), [], t(1), null)).toEqual(t(0));
    expect(SYNC_BATCH).toBe(200);
  });
});

describe("ReindexSearch (spec 09 §7 check-search-index)", () => {
  it("in check mode re-indexes only missing, changed or old-version documents, and removes gone ones", async () => {
    const { articles, index, indexer } = kit();
    const kept = item({ updatedAt: new Date("2026-12-01T00:00:00Z") });
    const changed = item({ updatedAt: new Date("2026-12-01T00:00:00Z") });
    const missing = item();
    for (const each of [kept, changed]) {
      articles.publish(each);
      await indexer.execute({ kind: "article", sourceId: each.sourceId, language: "ar" });
    }
    articles.publish({ ...changed, title: "جديد", updatedAt: new Date("2026-12-10T00:00:00Z") });
    articles.publish(missing);
    const gone = item();
    articles.publish(gone);
    await indexer.execute({ kind: "article", sourceId: gone.sourceId, language: "ar" });
    articles.hide(gone.sourceId, now);

    const counts = await new ReindexSearch([articles], index, indexer).execute({ mode: "check" });
    expect(counts).toEqual({ indexed: 2, removed: 1, failed: 0 });
    expect([...index.documents.values()].find((doc) => doc.sourceId === changed.sourceId)?.title).toBe("جديد");
  });

  it("in full mode re-indexes everything, within the limit", async () => {
    const { articles, index, indexer } = kit();
    for (let i = 0; i < 3; i++) articles.publish(item());
    expect(await new ReindexSearch([articles], index, indexer).execute({ mode: "full", limit: 2 })).toEqual({ indexed: 2, removed: 0, failed: 0 });
  });
});

describe("SearchContent (R-SEARCH-01)", () => {
  async function searchKit() {
    const { articles, index, indexer } = kit();
    const add = async (overrides: Parameters<typeof item>[0]) => {
      const each = item(overrides);
      articles.publish(each);
      await indexer.execute({ kind: "article", sourceId: each.sourceId, language: each.language });
      return each;
    };
    const search = new SearchContent(index, new FixedSectionNames({ s1: "محليات" }), new FixedHitImages({ m1: { url: "https://media/m1.webp", width: 800, height: 450, alt: null } }), new FixedClock(now));
    return { add, search };
  }

  it("finds Arabic words whatever their spelling, title before body, then newest", async () => {
    const { add, search } = await searchKit();
    const inBody = await add({ title: "خبر", bodyText: "عن الإعلام", publishedAt: new Date("2026-12-17T00:00:00Z") });
    const olderTitle = await add({ title: "الإعلام اليوم", publishedAt: new Date("2026-12-01T00:00:00Z"), sectionId: "s1", imageMediaId: "m1" });
    const newerTitle = await add({ title: "مستقبل الاعلام", publishedAt: new Date("2026-12-10T00:00:00Z") });
    const result = await search.execute({ q: "الاعلام", language: "ar" });
    expect(result.items.map((hit) => hit.title)).toEqual([newerTitle.title, olderTitle.title, inBody.title]);
    expect(result.total).toBe(3);
    expect(result.term).toBe("اعلام");
    expect(result.items[1]).toMatchObject({ sectionName: "محليات", image: { url: "https://media/m1.webp" }, highlights: [[0, 7]] });
    expect(result.closeMatches).toEqual([]);
  });

  it("filters by type, section and period, and keeps languages apart", async () => {
    const { add, search } = await searchKit();
    await add({ title: "اقتصاد الكويت", articleType: "analysis", sectionId: "s1", publishedAt: new Date("2026-12-15T00:00:00Z") });
    await add({ title: "اقتصاد قديم", articleType: "news", publishedAt: new Date("2025-01-01T00:00:00Z") });
    await add({ title: "Economy", language: "en" });
    expect((await search.execute({ q: "اقتصاد", language: "ar", type: "analysis" })).total).toBe(1);
    expect((await search.execute({ q: "اقتصاد", language: "ar", sectionId: "s1" })).total).toBe(1);
    expect((await search.execute({ q: "اقتصاد", language: "ar", period: "month" })).total).toBe(1);
    expect((await search.execute({ q: "اقتصاد", language: "en" })).total).toBe(0);
  });

  it("matches a half-typed last word", async () => {
    const { add, search } = await searchKit();
    await add({ title: "الانتخابات البرلمانية" });
    expect((await search.execute({ q: "انتخا", language: "ar" })).total).toBe(1);
  });

  it("offers close matches only when nothing matches", async () => {
    const { add, search } = await searchKit();
    await add({ title: "الإسكان" });
    const result = await search.execute({ q: "اسكن", language: "ar" });
    expect(result.total).toBe(0);
    expect(result.closeMatches.map((hit) => hit.title)).toEqual(["الإسكان"]);
  });

  it("shows 10 × page results and says whether there are more, up to page 20", async () => {
    const { add, search } = await searchKit();
    for (let i = 0; i < 12; i++) await add({ title: `اقتصاد ${i}` });
    const first = await search.execute({ q: "اقتصاد", language: "ar" });
    expect([first.items.length, first.hasMore]).toEqual([10, true]);
    const second = await search.execute({ q: "اقتصاد", language: "ar", page: 2 });
    expect([second.items.length, second.hasMore]).toEqual([12, false]);
    expect((await search.execute({ q: "اقتصاد", language: "ar", page: 21 })).page).toBe(20);
  });

  it("refuses a one-letter term", async () => {
    const { search } = await searchKit();
    await expect(search.execute({ q: "ا", language: "ar" })).rejects.toBeInstanceOf(SearchTermTooShortError);
  });
});

describe("RecordSearch (A-STATS-11)", () => {
  it("records the normalised term to the minute, and skips bots and staff", async () => {
    const log = new RecordingSearchLog();
    const record = new RecordSearch(log, new SequentialIds(), new FixedClock(new Date("2026-12-18T10:07:42.123Z")));
    const reader = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1";
    expect(await record.execute({ term: "اعلام", language: "ar", resultsCount: 3, userAgent: reader, hasStaffCookie: false })).toBe("recorded");
    expect(await record.execute({ term: "اعلام", language: "ar", resultsCount: 3, userAgent: "Googlebot/2.1", hasStaffCookie: false })).toBe("skipped");
    expect(await record.execute({ term: "اعلام", language: "ar", resultsCount: 3, userAgent: reader, hasStaffCookie: true })).toBe("skipped");
    expect(log.entries).toEqual([{ id: expect.any(String), term: "اعلام", language: "ar", resultsCount: 3, searchedAt: new Date("2026-12-18T10:07:00.000Z") }]);
  });

  it("purges terms older than 13 months", async () => {
    const log = new RecordingSearchLog();
    log.entries.push({ id: "old", term: "a", language: "ar", resultsCount: 0, searchedAt: new Date("2025-11-15T00:00:00Z") });
    log.entries.push({ id: "new", term: "b", language: "ar", resultsCount: 0, searchedAt: new Date("2025-11-20T00:00:00Z") });
    expect(await new PurgeOldSearchQueries(log, new FixedClock(now)).execute()).toEqual({ searchQueries: 1 });
    expect(log.entries.map((entry) => entry.id)).toEqual(["new"]);
  });
});
