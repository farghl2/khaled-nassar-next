import { describe, expect, it } from "vitest";
import { COVER_HUES } from "@/shared/vocabulary/works";
import { hueFromTitle, rolesFor, Work, type WorkFields } from "../work";
import { WorksFieldError } from "../works-errors";

const now = new Date("2026-12-18T10:00:00Z");
const fields = (overrides: Partial<WorkFields> = {}): WorkFields => ({
  title: { ar: "ذاكرة الملح" },
  author: { ar: "منى الصالح" },
  year: 2025,
  bookLanguage: "ar",
  kinds: ["copy_editing", "proofreading"],
  ...overrides,
});
const make = (overrides: Partial<WorkFields> = {}) => Work.create({ id: "w1", fields: fields(overrides), position: 0, createdBy: "staff-1", now });

function fieldOf(run: () => unknown): Record<string, string[]> | undefined {
  try {
    run();
  } catch (error) {
    if (error instanceof WorksFieldError) return error.fieldErrors;
    throw error;
  }
  return undefined;
}

describe("Work (spec 10 §3.1)", () => {
  it("creates a visible, not featured work with kinds in their fixed order", () => {
    const work = make();
    expect(work.props).toMatchObject({ isVisible: true, isFeatured: false, kinds: ["proofreading", "copy_editing"], pages: null, link: null, coverMediaId: null });
    expect(COVER_HUES).toContain(work.props.coverHue);
  });

  it("needs title and author only in the book's language", () => {
    expect(fieldOf(() => make({ title: { en: "The Memory of Salt" } }))).toEqual({ "title.ar": ["required"] });
    expect(fieldOf(() => make({ author: { en: "Mona" } }))).toEqual({ "author.ar": ["required"] });
    expect(() => make({ bookLanguage: "en", title: { en: "Letters" }, author: { en: "Sarah" } })).not.toThrow();
  });

  it("refuses texts over their limits", () => {
    expect(fieldOf(() => make({ title: { ar: "ا".repeat(201) } }))).toEqual({ "title.ar": ["too_long"] });
    expect(fieldOf(() => make({ publisher: { en: "x".repeat(121) } }))).toEqual({ "publisher.en": ["too_long"] });
    expect(fieldOf(() => make({ note: { ar: "ن".repeat(161) } }))).toEqual({ "note.ar": ["too_long"] });
    expect(() => make({ note: { ar: "ن".repeat(160) } })).not.toThrow();
  });

  it("accepts years from 1900 to next year (Kuwait time)", () => {
    expect(fieldOf(() => make({ year: 1899 }))).toEqual({ year: ["invalid"] });
    expect(() => make({ year: 1900 })).not.toThrow();
    expect(() => make({ year: 2027 })).not.toThrow();
    expect(fieldOf(() => make({ year: 2028 }))).toEqual({ year: ["invalid"] });
    expect(fieldOf(() => make({ year: 2020.5 }))).toEqual({ year: ["invalid"] });
  });

  it("checks pages", () => {
    expect(make({ pages: 312 }).props.pages).toBe(312);
    expect(fieldOf(() => make({ pages: 0 }))).toEqual({ pages: ["invalid"] });
    expect(fieldOf(() => make({ pages: 5001 }))).toEqual({ pages: ["invalid"] });
  });

  it("needs at least one known kind, no repeats", () => {
    expect(fieldOf(() => make({ kinds: [] }))).toEqual({ kinds: ["required"] });
    expect(fieldOf(() => make({ kinds: ["typing"] }))).toEqual({ kinds: ["invalid"] });
    expect(make({ kinds: ["fact_checking", "fact_checking"] }).props.kinds).toEqual(["fact_checking"]);
  });

  it("keeps https links, upgrades http and refuses others", () => {
    expect(make({ link: "https://example.com/book" }).props.link).toBe("https://example.com/book");
    expect(make({ link: "http://example.com/book" }).props.link).toBe("https://example.com/book");
    expect(make({ link: "  " }).props.link).toBeNull();
    expect(fieldOf(() => make({ link: "ftp://example.com" }))).toEqual({ link: ["invalid"] });
    expect(fieldOf(() => make({ link: "not a url" }))).toEqual({ link: ["invalid"] });
    expect(fieldOf(() => make({ link: `https://example.com/${"a".repeat(500)}` }))).toEqual({ link: ["too_long"] });
  });

  it("takes a chosen hue and refuses others", () => {
    expect(make({ coverHue: 260 }).props.coverHue).toBe(260);
    expect(fieldOf(() => make({ coverHue: 100 }))).toEqual({ coverHue: ["invalid"] });
  });

  it("picks the same hue for the same title", () => {
    expect(hueFromTitle("ذاكرة الملح")).toBe(hueFromTitle("ذاكرة الملح"));
    expect(COVER_HUES).toContain(hueFromTitle("Letters from the Sea"));
  });

  it("maps kinds to structured data roles", () => {
    expect(rolesFor(["copy_editing"])).toEqual(["editor"]);
    expect(rolesFor(["proofreading", "fact_checking"])).toEqual(["contributor"]);
    expect(rolesFor(["proofreading", "editorial_review"])).toEqual(["editor", "contributor"]);
  });

  it("updates the whole form and keeps flags not sent", () => {
    const work = make({ isFeatured: true });
    const later = new Date("2026-12-19T10:00:00Z");
    work.update(fields({ title: { ar: "عنوان جديد" } }), later);
    expect(work.props).toMatchObject({ title: { ar: "عنوان جديد", en: "" }, isFeatured: true, updatedAt: later });
    work.update(fields({ isVisible: false, isFeatured: false }), later);
    expect(work.props).toMatchObject({ isVisible: false, isFeatured: false });
  });

  it("sets the list's switches one at a time", () => {
    const work = make();
    work.setFlags({ isFeatured: true }, now);
    expect(work.props).toMatchObject({ isVisible: true, isFeatured: true });
    work.setFlags({ isVisible: false }, now);
    expect(work.props).toMatchObject({ isVisible: false, isFeatured: true });
    expect(Work.restore(work.props).id).toBe("w1");
  });
});
