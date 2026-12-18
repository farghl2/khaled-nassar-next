import { describe, expect, it } from "vitest";
import { highlightsIn } from "../highlights";
import { periodStart } from "../search-filters";
import { parseSearchTerm, SearchTermTooShortError } from "../search-term";

describe("SearchTerm (spec 09 §3.8)", () => {
  it("refuses fewer than 2 letters", () => {
    expect(() => parseSearchTerm("ا")).toThrow(SearchTermTooShortError);
    expect(() => parseSearchTerm("  ؟! ")).toThrow(SearchTermTooShortError);
    expect(parseSearchTerm("اب").words).toEqual(["اب"]);
  });

  it("cuts the term at 100 characters", () => {
    const term = parseSearchTerm("ب".repeat(101));
    expect(term.raw.length).toBe(100);
  });

  it("normalises into words, Latin on an Arabic page included", () => {
    expect(parseSearchTerm("الإعلام KNET").words).toEqual(["اعلام", "knet"]);
  });

  it("keeps at most 10 words", () => {
    expect(parseSearchTerm("a1 b2 c3 d4 e5 f6 g7 h8 i9 j10 k11").words).toHaveLength(10);
  });
});

describe("search highlights", () => {
  it("marks the original title words that match, whatever their spelling", () => {
    const title = "الإعلام الكويتي في 2026";
    expect(highlightsIn(title, ["اعلام"])).toEqual([[0, 7]]);
    expect(highlightsIn(title, ["كويت", "2026"])).toEqual([
      [8, 15],
      [19, 23],
    ]);
    expect(highlightsIn(title, [])).toEqual([]);
  });

  it("matches a half-typed word", () => {
    expect(highlightsIn("Housing plans", ["hous"])).toEqual([[0, 7]]);
  });
});

describe("search periods", () => {
  const now = new Date("2026-12-18T10:00:00Z");
  it("rolls back 7, 30 or 365 days, or none", () => {
    expect(periodStart("any", now)).toBeNull();
    expect(periodStart("week", now)).toEqual(new Date("2026-12-11T10:00:00Z"));
    expect(periodStart("month", now)).toEqual(new Date("2026-11-18T10:00:00Z"));
    expect(periodStart("year", now)).toEqual(new Date("2025-12-18T10:00:00Z"));
  });
});
