import { describe, expect, it } from "vitest";
import type { PublicWorkDto } from "@/shared/contracts/works.contract";
import { worksFilterFrom, worksHref } from "../lib/works-filter";
import { worksJsonLd } from "../lib/works-json-ld";

describe("works filters", () => {
  it("reads known kinds and languages and ignores the rest", () => {
    expect(worksFilterFrom({ kind: "fact_checking", language: "en" })).toEqual({ kind: "fact_checking", bookLanguage: "en" });
    expect(worksFilterFrom({ kind: ["proofreading", "x"], language: "fr" })).toEqual({ kind: "proofreading" });
    expect(worksFilterFrom({})).toEqual({});
  });

  it("builds each filter's link", () => {
    expect(worksHref("ar", {})).toBe("/ar/works");
    expect(worksHref("en", { kind: "copy_editing", bookLanguage: "ar" })).toBe("/en/works?kind=copy_editing&language=ar");
  });
});

describe("worksJsonLd", () => {
  const work: PublicWorkDto = {
    id: "00000000-0000-7000-8000-000000000001",
    title: { text: "ذاكرة الملح", language: "ar" },
    author: { text: "منى الصالح", language: "ar" },
    publisher: { text: "دار", language: "ar" },
    genre: null,
    note: null,
    year: 2025,
    bookLanguage: "ar",
    pages: 320,
    kinds: ["proofreading", "fact_checking"],
    roles: ["editor", "contributor"],
    cover: null,
    coverHue: 210,
    link: "https://example.com/book",
    isFeatured: true,
  };

  it("lists each book with the journalist as editor or contributor", () => {
    const data = worksJsonLd({ siteUrl: "https://site.example", language: "en", name: "Works", works: [work], personId: "https://site.example/#person" });
    expect(data["@id"]).toBe("https://site.example/en/works");
    expect(data.mainEntity.itemListElement[0]?.item).toMatchObject({
      "@type": "Book",
      name: "ذاكرة الملح",
      inLanguage: "ar-KW",
      numberOfPages: 320,
      sameAs: "https://example.com/book",
      editor: { "@id": "https://site.example/#person" },
      contributor: { "@id": "https://site.example/#person" },
    });
  });
});
