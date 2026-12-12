import { ABOUT_SECTIONS } from "@/shared/vocabulary/about-page";
import { ABOUT_DEFAULTS, aboutGroup, bioMissingIn, experienceNewestFirst, type AboutValue, type Experience } from "../groups/about";
import { normaliseValue } from "../settings-value";
import { InvalidYearsError, VideoHostNotAllowedError } from "../site-settings-errors";

const NOW = new Date("2026-12-12T10:00:00Z");
const check = (change: Partial<AboutValue>) => aboutGroup.check({ ...ABOUT_DEFAULTS, ...change }, { before: ABOUT_DEFAULTS, now: NOW });
const job = (fromYear: number, toYear: number | null): Experience => ({ role: { ar: "محرر", en: "Editor" }, organisation: { ar: "جريدة", en: "Paper" }, fromYear, toYear });

describe("About rules (spec 08 §3.1)", () => {
  it("accepts years up to this year and an end in the start year", () => {
    expect(() => check({ experience: [job(2010, 2026), job(2026, null), job(2015, 2015)] })).not.toThrow();
    expect(() => check({ awards: [{ name: { ar: "جائزة", en: "Award" }, year: 2026 }] })).not.toThrow();
  });

  it("refuses a start or end after this year, and an end before the start", () => {
    expect(() => check({ experience: [job(2027, null)] })).toThrow(InvalidYearsError);
    expect(() => check({ experience: [job(2020, 2027)] })).toThrow(InvalidYearsError);
    expect(() => check({ experience: [job(2020, 2019)] })).toThrow(InvalidYearsError);
    expect(() => check({ awards: [{ name: { ar: "جائزة", en: "Award" }, year: 2027 }] })).toThrow(InvalidYearsError);
  });

  it("takes an intro video from YouTube or Vimeo only", () => {
    expect(() => check({ introVideoUrl: "" })).not.toThrow();
    expect(() => check({ introVideoUrl: "https://youtu.be/dQw4w9WgXcQ" })).not.toThrow();
    expect(() => check({ introVideoUrl: "https://vimeo.com/76979871" })).not.toThrow();
    expect(() => check({ introVideoUrl: "https://example.com/video.mp4" })).toThrow(VideoHostNotAllowedError);
    expect(() => check({ introVideoUrl: "https://www.youtube.com/@khaled" })).toThrow(VideoHostNotAllowedError);
  });
});

describe("experience order", () => {
  it("stores current roles first, then by the latest start", () => {
    const sorted = experienceNewestFirst([job(2005, 2010), job(2018, null), job(2012, 2020), job(2021, null)]);
    expect(sorted.map((item) => [item.fromYear, item.toYear])).toEqual([
      [2021, null],
      [2018, null],
      [2012, 2020],
      [2005, 2010],
    ]);
    expect(aboutGroup.tidy?.({ ...ABOUT_DEFAULTS, experience: [job(2005, 2010), job(2018, null)] }).experience[0]?.fromYear).toBe(2018);
  });
});

describe("normalising a stored About value", () => {
  it("adds sections shipped since the save at the end, hidden, and drops unknown ones and networks", () => {
    const value = normaliseValue(aboutGroup, { ...ABOUT_DEFAULTS, sections: [{ key: "articles", visible: true }, { key: "retired", visible: true }, { key: "bio", visible: false }], hiddenSocials: ["x", "myspace"] });
    expect(value.sections.slice(0, 2)).toEqual([
      { key: "articles", visible: true },
      { key: "bio", visible: false },
    ]);
    expect(value.sections).toHaveLength(ABOUT_SECTIONS.length);
    expect(value.sections.slice(2).every((section) => !section.visible)).toBe(true);
    expect(value.hiddenSocials).toEqual(["x"]);
  });
});

describe("what the About value points to and its summary", () => {
  it("names the selected articles per language", () => {
    const value = { ...ABOUT_DEFAULTS, selectedArticles: { ar: ["a1"], en: ["e1", "e2"] } };
    expect(aboutGroup.references?.(value)).toEqual({ field: "selectedArticles", sectionIds: [], pageIds: [], articleIds: { ar: ["a1"], en: ["e1", "e2"] } });
  });

  it("flags a language with no bio (F-J30)", () => {
    const value: AboutValue = { ...ABOUT_DEFAULTS, shortBio: { ar: "صحفي", en: "" }, longBio: { ar: [], en: [{ type: "paragraph", content: [{ text: "  " }] }] } };
    expect(bioMissingIn(value, "ar")).toBe(false);
    expect(bioMissingIn(value, "en")).toBe(true);
    expect(aboutGroup.summary(value)).toMatchObject({ bioMissingIn: ["en"], hasPhoto: false, sectionsShown: ABOUT_SECTIONS.length });
  });
});
