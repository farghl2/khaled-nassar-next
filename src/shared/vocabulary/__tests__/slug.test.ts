import { SLUG_MAX_LENGTH, isSlug, suggestSlug } from "../slug";

describe("slugs (URLs and slugs: English only, lowercase, hyphens)", () => {
  it.each(["economy", "local-politics", "gcc-2030", "ab"])("accepts %s", (value) => {
    expect(isSlug(value)).toBe(true);
  });

  it.each(["", "a", "Economy", "local politics", "local--politics", "-economy", "economy-", "اقتصاد", "café", "a".repeat(SLUG_MAX_LENGTH + 1)])(
    "rejects %j",
    (value) => {
      expect(isSlug(value)).toBe(false);
    },
  );

  it("accepts the maximum length", () => {
    expect(isSlug("a".repeat(SLUG_MAX_LENGTH))).toBe(true);
  });

  it("suggests a slug from an English name", () => {
    expect(suggestSlug("Ministry of Information")).toBe("ministry-of-information");
    expect(suggestSlug("  Café  Society! ")).toBe("cafe-society");
    expect(suggestSlug("GCC & Kuwait's 2030 plan")).toBe("gcc-kuwait-s-2030-plan");
  });

  it("suggests nothing for a name with no Latin letters or digits", () => {
    expect(suggestSlug("وزارة الإعلام")).toBe("");
  });

  it("cuts a long suggestion on a word boundary", () => {
    const suggestion = suggestSlug(`${"word ".repeat(30)}end`);
    expect(suggestion.length).toBeLessThanOrEqual(SLUG_MAX_LENGTH);
    expect(suggestion.endsWith("-")).toBe(false);
    expect(isSlug(suggestion)).toBe(true);
  });
});
