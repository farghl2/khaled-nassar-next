import { describe, expect, it } from "vitest";
import {
  emptyItem,
  isComplete,
  isUnfinished,
  itemsFromBrief,
  kuwaitClock,
  kuwaitInstant,
  kuwaitToday,
  linkArticle,
  matchesSaved,
  moveItem,
  readiness,
  savePayload,
  type EditableItem,
} from "../lib/brief-items";

const item = (what: string, why: string, extra: Partial<EditableItem> = {}): EditableItem => ({ ...emptyItem(), whatHappened: what, whyItMatters: why, ...extra });
const option = { articleId: "a1", slug: "media-law", title: "قانون الإعلام", publishedAt: "2026-12-01T10:00:00.000Z", prefill: { whatHappened: "القانون يتطلب ترخيص", whyItMatters: "وضعك يتغير" } };

describe("brief items in the editor (spec 06 §8.2)", () => {
  it("sends only complete items, trimmed, with an empty take as null", () => {
    const items = [item(" شنو صار ", "ليش يهمك", { myTake: "  " }), item("نص", ""), item("", "")];
    expect(savePayload(items)).toEqual([{ articleId: null, whatHappened: "شنو صار", whyItMatters: "ليش يهمك", myTake: null }]);
    expect(isComplete(item("x".repeat(201), "y"))).toBe(false);
    expect(isComplete(item("x", "y", { myTake: "z".repeat(301) }))).toBe(false);
  });

  it("reads the saved items in order and knows when nothing changed", () => {
    const brief = {
      items: [
        { position: 2, articleId: null, articleTitle: null, articleSlug: null, whatHappened: "ثاني", whyItMatters: "ب", myTake: null },
        { position: 1, articleId: "a1", articleTitle: "عنوان", articleSlug: "s", whatHappened: "أول", whyItMatters: "أ", myTake: "رأي" },
      ],
    };
    const items = itemsFromBrief(brief);
    expect(items.map((entry) => entry.whatHappened)).toEqual(["أول", "ثاني"]);
    expect(items[0]).toMatchObject({ articleId: "a1", articleTitle: "عنوان", myTake: "رأي" });
    expect(matchesSaved(items, brief)).toBe(true);
    expect(matchesSaved([...items, item("", "")], brief)).toBe(true);
    expect(matchesSaved(moveItem(items, 0, 1), brief)).toBe(false);
  });

  it("moves an item to any place, and ignores moves outside the list", () => {
    const [a, b, c] = [item("a", "1"), item("b", "2"), item("c", "3")];
    expect(moveItem([a, b, c], 2, 0)).toEqual([c, a, b]);
    expect(moveItem([a, b, c], 0, 1)).toEqual([b, a, c]);
    expect(moveItem([a, b, c], 0, 5)).toEqual([a, b, c]);
  });

  it("linking an article fills only the empty fields with its prefill", () => {
    expect(linkArticle(emptyItem(), option)).toMatchObject({ articleId: "a1", articleTitle: "قانون الإعلام", whatHappened: "القانون يتطلب ترخيص", whyItMatters: "وضعك يتغير" });
    expect(linkArticle(item("نصي", ""), option)).toMatchObject({ whatHappened: "نصي", whyItMatters: "وضعك يتغير" });
    expect(linkArticle(emptyItem(), { ...option, prefill: { whatHappened: "x", whyItMatters: null } }).whyItMatters).toBe("");
  });

  it("an item with some text but not both required fields is unfinished; an empty one isn't", () => {
    expect(isUnfinished(item("نص", ""))).toBe(true);
    expect(isUnfinished(item("", ""))).toBe(false);
    expect(isUnfinished(item("a", "b"))).toBe(false);
  });

  it("needs 3 to 5 complete items to publish", () => {
    expect(readiness([item("a", "1"), item("b", "2"), item("c", "")])).toEqual({ complete: 2, enough: false });
    expect(readiness([item("a", "1"), item("b", "2"), item("c", "3")])).toEqual({ complete: 3, enough: true });
  });

  it("converts Kuwait clock times (UTC+3) both ways", () => {
    expect(kuwaitInstant("2026-12-02", "07:00")).toBe("2026-12-02T04:00:00.000Z");
    expect(kuwaitClock("2026-12-02T04:00:00.000Z")).toBe("07:00");
    expect(kuwaitToday(new Date("2026-12-01T21:01:00Z"))).toBe("2026-12-02");
  });
});

describe("brief labels", () => {
  it("names the day and language in the dashboard's language", async () => {
    const { briefDayLabel, kuwaitDay } = await import("../lib/brief-labels");
    expect(kuwaitDay("2026-12-02", "ar")).toBe("2 ديسمبر 2026");
    expect(kuwaitDay("2026-12-02", "en")).toBe("December 2, 2026");
    expect(briefDayLabel("2026-12-02", "ar", "ar")).toBe("موجز 2 ديسمبر 2026 · عربي");
    expect(briefDayLabel("2026-12-02", "en", "en")).toBe("Brief · December 2, 2026 · English");
  });
});
