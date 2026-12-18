import { describe, expect, it } from "vitest";
import { normalizeForSearch } from "../normalize-for-search";

describe("normalizeForSearch (spec 09 §3.8; normalizeArabic keeps its own tests)", () => {
  it("treats the letter forms alike", () => {
    expect(normalizeForSearch("أحمد")).toBe(normalizeForSearch("احمد"));
    expect(normalizeForSearch("مدرسة")).toBe(normalizeForSearch("مدرسه"));
    expect(normalizeForSearch("مستشفى")).toBe(normalizeForSearch("مستشفي"));
  });

  it("drops diacritics and tatweel", () => {
    expect(normalizeForSearch("مُدَرِّسَة")).toBe("مدرسه");
    expect(normalizeForSearch("الكـــويت")).toBe("كويت");
  });

  it("turns Arabic-Indic and Persian digits into Latin digits", () => {
    expect(normalizeForSearch("٢٠٢٦")).toBe("2026");
    expect(normalizeForSearch("۱۴")).toBe("14");
  });

  it("turns punctuation into spaces", () => {
    expect(normalizeForSearch("الإسكان، والتعليم؟ (2026)")).toBe("اسكان تعليم 2026");
    expect(normalizeForSearch("COVID-19")).toBe("covid 19");
  });

  it("drops ال, and ال after و ب ف ك, and لل", () => {
    expect(normalizeForSearch("الإسكان")).toBe("اسكان");
    expect(normalizeForSearch("والإسكان")).toBe("اسكان");
    expect(normalizeForSearch("بالإسكان")).toBe("اسكان");
    expect(normalizeForSearch("فالإسكان")).toBe("اسكان");
    expect(normalizeForSearch("كالإسكان")).toBe("اسكان");
    expect(normalizeForSearch("للإسكان")).toBe("اسكان");
  });

  it("keeps short words whole", () => {
    expect(normalizeForSearch("ال")).toBe("ال");
    expect(normalizeForSearch("الى")).toBe("الي");
    expect(normalizeForSearch("والد")).toBe("والد");
    expect(normalizeForSearch("لله")).toBe("لله");
  });

  it("lowercases English and keeps it", () => {
    expect(normalizeForSearch("Housing KNET")).toBe("housing knet");
  });

  it("is idempotent", () => {
    for (const text of ["والإسكان للمواطنين ٢٠٢٦", "Housing, houses!", "مُدَرِّسَة الكـــويت"]) {
      expect(normalizeForSearch(normalizeForSearch(text))).toBe(normalizeForSearch(text));
    }
  });
});
