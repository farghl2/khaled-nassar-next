import { StoryFile } from "../story-file";
import { TimelineMoveNotAllowedError } from "../story-file-errors";
import {
  type ArticleFactsById,
  dashboardDay,
  languagePresence,
  latestForArticle,
  type LinkedArticleFacts,
  moveWithinDay,
  nextPositionOnDay,
  orderTimeline,
  publicEntries,
  startOfKuwaitDay,
  updatesSummary,
  visibleIn,
} from "../timeline";
import { TimelineEvent } from "../timeline-event";

const now = new Date("2026-12-04T10:00:00Z");

const manual = (id: string, eventDate: string, overrides: Partial<Parameters<typeof TimelineEvent.createManual>[0]> = {}) =>
  TimelineEvent.createManual({ id, storyFileId: "f-1", eventDate, textAr: `حدث ${id}`, sourceAr: "مصدر", position: 1, createdBy: "u-1", now, ...overrides });

const linked = (id: string, articleId: string) => TimelineEvent.createLinked({ id, storyFileId: "f-1", articleId, position: 1, createdBy: "u-1", now });

// Published in English only, on 2026-12-02 at 23:00 UTC = 2026-12-03 in Kuwait.
const englishOnly: LinkedArticleFacts = {
  articleId: "a-1",
  slug: "assembly-vote",
  archived: false,
  translations: [
    { language: "ar", status: "draft", published: false, title: "تصويت المجلس", firstPublishedAt: null },
    { language: "en", status: "published", published: true, title: "The assembly votes", firstPublishedAt: new Date("2026-12-02T23:00:00Z") },
  ],
};
const articles: ArticleFactsById = new Map([["a-1", englishOnly]]);

const publicFile = (whereEn: string | null = "Where things stand") => {
  const file = StoryFile.create({ id: "f-1", nameAr: "ملف", nameEn: "File", whereAr: "وين وصلنا", whereEn, slug: "file", imageId: "m-1", createdBy: "u-1", now });
  file.makePublic(now);
  return file;
};

describe("timeline read rules (spec 05 §3.3, §3.5)", () => {
  it("shows a manual event in the languages it has a line for", () => {
    expect(visibleIn(manual("e-1", "2026-12-01"), articles)).toEqual(["ar"]);
  });

  it("shows a linked event where its article is published", () => {
    expect(visibleIn(linked("e-2", "a-1"), articles)).toEqual(["en"]);
    expect(visibleIn(linked("e-3", "unknown"), articles)).toEqual([]);
  });

  it("hides hidden events and events of archived articles", () => {
    const hidden = manual("e-1", "2026-12-01", { isHidden: true });
    expect(visibleIn(hidden, articles)).toEqual([]);
    const archived = new Map([["a-1", { ...englishOnly, archived: true }]]);
    expect(visibleIn(linked("e-2", "a-1"), archived)).toEqual([]);
  });

  it("dates a linked event by its earliest first-publish day in Kuwait, or none yet", () => {
    expect(dashboardDay(linked("e-2", "a-1"), articles)).toBe("2026-12-03");
    expect(dashboardDay(linked("e-3", "unknown"), articles)).toBeNull();
    expect(dashboardDay(manual("e-1", "2026-12-01"), articles)).toBe("2026-12-01");
  });

  it("orders by day newest first, then position, then newest created; undated first", () => {
    const entry = (id: string, day: string | null, position: number, created: string) => ({ id, day, position, createdAt: new Date(created) });
    const ordered = orderTimeline([
      entry("old", "2026-11-01", 1, "2026-11-01T00:00:00Z"),
      entry("b", "2026-12-01", 2, "2026-12-01T00:00:00Z"),
      entry("a", "2026-12-01", 1, "2026-12-01T00:00:00Z"),
      entry("pending", null, 1, "2026-12-01T00:00:00Z"),
      entry("a-newer", "2026-12-01", 1, "2026-12-02T00:00:00Z"),
    ]);
    expect(ordered.map((e) => e.id)).toEqual(["pending", "a-newer", "a", "b", "old"]);
  });

  it("puts a new entry at the end of its day", () => {
    const entries = [
      { day: "2026-12-01", position: 1, createdAt: now },
      { day: "2026-12-01", position: 4, createdAt: now },
      { day: null, position: 2, createdAt: now },
    ];
    expect(nextPositionOnDay(entries, "2026-12-01")).toBe(5);
    expect(nextPositionOnDay(entries, null)).toBe(3);
    expect(nextPositionOnDay(entries, "2026-12-02")).toBe(1);
  });

  describe("moveWithinDay", () => {
    const entries = [
      { id: "a", day: "2026-12-02", position: 1, createdAt: now },
      { id: "b", day: "2026-12-02", position: 2, createdAt: now },
      { id: "c", day: "2026-12-02", position: 3, createdAt: now },
      { id: "d", day: "2026-12-01", position: 1, createdAt: now },
      { id: "p", day: null, position: 1, createdAt: now },
    ];

    it("swaps with the neighbour on the same day and renumbers the day", () => {
      expect([...moveWithinDay(entries, "b", "up")]).toEqual([["b", 1], ["a", 2], ["c", 3]]);
      expect([...moveWithinDay(entries, "b", "down")]).toEqual([["a", 1], ["c", 2], ["b", 3]]);
    });

    it("refuses to cross a day, or to move an undated entry", () => {
      expect(() => moveWithinDay(entries, "a", "up")).toThrow(TimelineMoveNotAllowedError);
      expect(() => moveWithinDay(entries, "c", "down")).toThrow(TimelineMoveNotAllowedError);
      expect(() => moveWithinDay(entries, "p", "down")).toThrow(TimelineMoveNotAllowedError);
      expect(() => moveWithinDay(entries, "missing", "up")).toThrow(TimelineMoveNotAllowedError);
    });
  });

  it("builds public entries per language with lines, days, links and sources", () => {
    const events = [manual("e-1", "2026-12-01", { textEn: "Event one", sourceEn: "Gazette" }), linked("e-2", "a-1")];

    const english = publicEntries(events, articles, "en");
    expect(english.map((e) => [e.id, e.day, e.line, e.articleSlug, e.sourceName])).toEqual([
      ["e-2", "2026-12-03", "The assembly votes", "assembly-vote", null],
      ["e-1", "2026-12-01", "Event one", null, "Gazette"],
    ]);
    expect(publicEntries(events, articles, "ar").map((e) => e.id)).toEqual(["e-1"]);
  });

  it("uses a linked event's custom line instead of the headline", () => {
    const event = linked("e-2", "a-1");
    event.updateLinked({ textEn: "The vote, in one line" }, now);
    expect(publicEntries([event], articles, "en")[0]?.line).toBe("The vote, in one line");
  });

  it("lists a public file in a language with text and at least one entry", () => {
    const file = publicFile();
    const events = [manual("e-1", "2026-12-01")];
    expect(languagePresence(file, publicEntries(events, articles, "ar"), "ar")).toBe("listed");
    expect(languagePresence(file, publicEntries(events, articles, "en"), "en")).toBe("not_in_language");
    expect(languagePresence(publicFile(null), publicEntries([linked("e-2", "a-1")], articles, "en"), "en")).toBe("not_in_language");
  });

  it("never lists a draft", () => {
    const file = StoryFile.create({ id: "f-1", nameAr: "ملف", whereAr: "وين", createdBy: "u-1", now });
    expect(languagePresence(file, publicEntries([manual("e-1", "2026-12-01")], articles, "ar"), "ar")).toBe("not_in_language");
  });

  it("counts updates and takes the later of the newest entry and the summary date", () => {
    const file = publicFile();
    const entries = publicEntries([manual("e-1", "2026-12-01"), manual("e-2", "2026-12-05")], articles, "ar");
    expect(updatesSummary(file, entries, "ar")).toEqual({ count: 2, lastUpdatedAt: startOfKuwaitDay("2026-12-05") });

    const older = publicEntries([manual("e-1", "2026-11-01")], articles, "ar");
    expect(updatesSummary(file, older, "ar")).toEqual({ count: 1, lastUpdatedAt: now });
    expect(updatesSummary(file, [], "ar")).toEqual({ count: 0, lastUpdatedAt: now });
  });

  it("gives the 3 newest entries other than the article's own", () => {
    const events = [
      linked("e-0", "a-1"),
      ...["2026-12-01", "2026-11-30", "2026-11-29", "2026-11-28"].map((day, i) => manual(`e-${i + 1}`, day, { textEn: "x", sourceEn: "s" })),
    ];
    const latest = latestForArticle(publicEntries(events, articles, "en"), "a-1");
    expect(latest.map((e) => e.id)).toEqual(["e-1", "e-2", "e-3"]);
  });
});
