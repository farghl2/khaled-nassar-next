import { nameKey, normalizeArabic } from "../normalize-arabic";

describe("normalizeArabic (ADR 010 rules)", () => {
  it("unifies alef and hamza forms", () => {
    expect(normalizeArabic("أحمد إبراهيم آل")).toBe(normalizeArabic("احمد ابراهيم ال"));
  });

  it("treats ta marbuta as ha and alef maqsura as ya", () => {
    expect(normalizeArabic("مدرسة")).toBe(normalizeArabic("مدرسه"));
    expect(normalizeArabic("مستشفى")).toBe(normalizeArabic("مستشفي"));
  });

  it("removes diacritics and tatweel", () => {
    expect(normalizeArabic("الكُوَيْت")).toBe(normalizeArabic("الكويت"));
    expect(normalizeArabic("الكــويت")).toBe(normalizeArabic("الكويت"));
  });

  it("drops the definite article at the start of each word", () => {
    expect(normalizeArabic("الإسكان")).toBe(normalizeArabic("اسكان"));
    expect(normalizeArabic("وزارة الإعلام")).toBe(normalizeArabic("وزارة اعلام"));
  });

  it("keeps short words that only look like they start with ال", () => {
    expect(normalizeArabic("ال")).toBe("ال");
  });

  it("collapses spaces and lowercases Latin text", () => {
    expect(normalizeArabic("  Kuwait   City ")).toBe("kuwait city");
  });
});

describe("nameKey (uniqueness of names)", () => {
  it("normalises Arabic names", () => {
    expect(nameKey("ar", "الإسكان")).toBe(nameKey("ar", "اسكان"));
  });

  it("lowercases and trims English names", () => {
    expect(nameKey("en", "  Kuwait  City")).toBe("kuwait city");
  });
});
