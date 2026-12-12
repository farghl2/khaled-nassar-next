import { languageCookie, otherLanguageOf, pathInLanguage, savedLanguageOf } from "../language-choice";

describe("savedLanguageOf", () => {
  it("reads a saved choice", () => {
    expect(savedLanguageOf("en")).toBe("en");
    expect(savedLanguageOf("ar")).toBe("ar");
  });

  it("is null when nothing valid is saved, so the site's default applies", () => {
    expect(savedLanguageOf(undefined)).toBeNull();
    expect(savedLanguageOf("fr")).toBeNull();
    expect(savedLanguageOf("")).toBeNull();
  });
});

describe("languageCookie", () => {
  it("keeps the choice for a year on the whole site", () => {
    expect(languageCookie("en")).toBe("kn_lang=en; Path=/; Max-Age=31536000; SameSite=Lax");
  });
});

describe("pathInLanguage", () => {
  it("swaps the language segment and keeps the rest", () => {
    expect(pathInLanguage("/ar/files", "en")).toBe("/en/files");
    expect(pathInLanguage("/en/sections/politics", "ar")).toBe("/ar/sections/politics");
    expect(pathInLanguage("/ar", "en")).toBe("/en");
    expect(pathInLanguage("/ar/", "en")).toBe("/en");
  });

  it("gives the language's home for a path without a language", () => {
    expect(pathInLanguage("/", "en")).toBe("/en");
    expect(pathInLanguage("/dashboard", "ar")).toBe("/ar");
  });
});

describe("otherLanguageOf", () => {
  it("flips the language", () => {
    expect(otherLanguageOf("ar")).toBe("en");
    expect(otherLanguageOf("en")).toBe("ar");
  });
});
