import { describe, expect, it } from "vitest";
import { bilingual, hasAny, orNull, shownIn } from "../bilingual-text";
import { isCalendarDay, kuwaitDay, kuwaitYear } from "../kuwait-day";

describe("BilingualText (spec 10 §3.1)", () => {
  it("trims and fills missing languages", () => {
    expect(bilingual({ ar: "  ذاكرة الملح " })).toEqual({ ar: "ذاكرة الملح", en: "" });
    expect(bilingual(null)).toEqual({ ar: "", en: "" });
  });

  it("shows the page language when filled", () => {
    expect(shownIn({ ar: "رواية", en: "Novel" }, "en")).toEqual({ text: "Novel", language: "en" });
  });

  it("falls back to the other language and says which", () => {
    expect(shownIn({ ar: "رواية", en: "" }, "en")).toEqual({ text: "رواية", language: "ar" });
    expect(shownIn({ ar: "", en: "Novel" }, "ar")).toEqual({ text: "Novel", language: "en" });
  });

  it("is null when both are empty", () => {
    expect(shownIn({ ar: "", en: "" }, "ar")).toBeNull();
    expect(hasAny({ ar: "", en: "" })).toBe(false);
    expect(hasAny({ ar: "", en: "x" })).toBe(true);
  });

  it("stores empty text as null", () => {
    expect(orNull("")).toBeNull();
    expect(orNull("a")).toBe("a");
  });
});

describe("Kuwait days", () => {
  it("turns at 21:00 UTC", () => {
    expect(kuwaitDay(new Date("2026-12-18T20:59:00Z"))).toBe("2026-12-18");
    expect(kuwaitDay(new Date("2026-12-18T21:00:00Z"))).toBe("2026-12-19");
    expect(kuwaitYear(new Date("2026-12-31T21:00:00Z"))).toBe(2027);
  });

  it("knows real calendar days", () => {
    expect(isCalendarDay("2026-02-28")).toBe(true);
    expect(isCalendarDay("2026-02-30")).toBe(false);
    expect(isCalendarDay("28-02-2026")).toBe(false);
  });
});
