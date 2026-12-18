import { describe, expect, it } from "vitest";
import { markedRuns, searchHref, searchPageQuery } from "../lib/search-params";

describe("search page query (spec 09 §8)", () => {
  it("reads the query leniently and keeps only valid filters", () => {
    expect(searchPageQuery({})).toEqual({ q: "", section: "", type: "", period: "any", page: 1 });
    expect(searchPageQuery({ q: "  الاعلام ", section: "not-a-uuid", type: "analysis", period: "month", page: "3" })).toEqual({ q: "الاعلام", section: "", type: "analysis", period: "month", page: 3 });
    expect(searchPageQuery({ q: ["a", "b"], period: "decade", page: "99", type: "<script>" })).toMatchObject({ q: "a", period: "any", page: 20, type: "" });
  });

  it("builds the next page's address without empty filters", () => {
    const query = searchPageQuery({ q: "اسكان", period: "week" });
    expect(searchHref("ar", query, 2)).toBe(`/ar/search?q=${encodeURIComponent("اسكان")}&period=week&page=2`);
  });

  it("splits a title into marked runs and ignores broken ranges", () => {
    expect(markedRuns("مستقبل الإعلام", [[7, 14]])).toEqual([
      { text: "مستقبل ", marked: false },
      { text: "الإعلام", marked: true },
    ]);
    expect(markedRuns("abc", [[2, 9], [1, 1]])).toEqual([{ text: "abc", marked: false }]);
  });
});
