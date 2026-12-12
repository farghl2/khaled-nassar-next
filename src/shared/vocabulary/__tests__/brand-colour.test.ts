import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  BRAND_COLOUR_PRESETS,
  DEFAULT_BRAND_COLOUR,
  MIN_CONTRAST,
  THEME_COLOURS,
  brandColourVerdict,
  contrast,
  deriveBrandTokens,
  rgbToHex,
} from "../brand-colour";

/** The value of a token inside the `:root` or dark-theme block of index.css. */
function cssToken(css: string, block: ":root" | '[data-theme="dark"]', token: string): string {
  const start = css.indexOf(`${block} {`);
  const body = css.slice(start, css.indexOf("}", start));
  const match = new RegExp(`--${token}:\\s*(#[0-9a-fA-F]{6})`).exec(body);
  if (!match?.[1]) throw new Error(`--${token} not found in ${block}`);
  return match[1].toLowerCase();
}

describe("brand colour (spec 08 §3.4)", () => {
  it("measures WCAG contrast", () => {
    expect(contrast("#ffffff", "#000000")).toBeCloseTo(21, 5);
    expect(contrast("#4fbfa8", THEME_COLOURS.lightBackground)).toBeCloseTo(2.09, 2);
  });

  it("gives the six presets their verdicts: five ok, #00796B a warning", () => {
    const verdicts = BRAND_COLOUR_PRESETS.map((colour) => [colour, brandColourVerdict(colour).verdict]);
    expect(verdicts).toEqual([
      ["#0e6b5c", "ok"],
      ["#1f4e8c", "ok"],
      ["#7a2e5c", "ok"],
      ["#9a4a12", "ok"],
      ["#2e2e2e", "ok"],
      ["#00796b", "warning"],
    ]);
    expect(brandColourVerdict("#0e6b5c").onBackground).toBe(5.96);
    expect(brandColourVerdict("#00796b").onBackground).toBe(4.94);
  });

  it("blocks the dark-theme teal on the light theme (2.09:1)", () => {
    expect(brandColourVerdict("#4fbfa8")).toMatchObject({ verdict: "blocked", onBackground: 2.09 });
  });

  it("warns for a red close to the breaking news red", () => {
    expect(brandColourVerdict("#b0102a")).toMatchObject({ verdict: "warning", reason: "close_to_breaking_red" });
  });

  it("keeps today's tokens for the default teal, dark #4fbfa8 included", () => {
    const tokens = deriveBrandTokens(DEFAULT_BRAND_COLOUR);
    expect(tokens.dark.primary).toBe("#4fbfa8");
    expect(tokens.light.primary).toBe(DEFAULT_BRAND_COLOUR);
  });

  it("uses the colours of src/app/styles/index.css, so a token change can't silently break the rule", () => {
    const css = readFileSync(join(process.cwd(), "src/app/styles/index.css"), "utf8");
    expect(cssToken(css, ":root", "background")).toBe(THEME_COLOURS.lightBackground);
    expect(cssToken(css, ":root", "card")).toBe(THEME_COLOURS.lightCard);
    expect(cssToken(css, ":root", "destructive")).toBe(THEME_COLOURS.breakingRed);
    expect(cssToken(css, '[data-theme="dark"]', "background")).toBe(THEME_COLOURS.darkBackground);
    expect(cssToken(css, '[data-theme="dark"]', "card")).toBe(THEME_COLOURS.darkCard);
    const defaults = deriveBrandTokens(DEFAULT_BRAND_COLOUR);
    for (const [token, key] of [["primary", "primary"], ["primary-foreground", "primaryForeground"], ["ring", "ring"], ["primary-soft", "primarySoft"]] as const) {
      expect(cssToken(css, ":root", token)).toBe(defaults.light[key]);
      expect(cssToken(css, '[data-theme="dark"]', token)).toBe(defaults.dark[key]);
    }
  });

  it("derives dark and soft tokens that pass every check, for 200 random colours that pass the light checks", () => {
    let seed = 42;
    const random = () => {
      seed = (seed * 1103515245 + 12345) % 2 ** 31;
      return seed / 2 ** 31;
    };
    let tested = 0;
    while (tested < 200) {
      const colour = rgbToHex({ r: random() * 255, g: random() * 255, b: random() * 255 });
      if (brandColourVerdict(colour).verdict === "blocked") continue;
      tested += 1;
      const { light, dark } = deriveBrandTokens(colour);
      expect(contrast("#ffffff", light.primary), colour).toBeGreaterThanOrEqual(MIN_CONTRAST);
      expect(contrast(light.primary, light.primarySoft), colour).toBeGreaterThanOrEqual(MIN_CONTRAST);
      expect(contrast(dark.primary, THEME_COLOURS.darkBackground), colour).toBeGreaterThanOrEqual(MIN_CONTRAST);
      expect(contrast(dark.primary, THEME_COLOURS.darkCard), colour).toBeGreaterThanOrEqual(MIN_CONTRAST);
      expect(contrast(dark.primaryForeground, dark.primary), colour).toBeGreaterThanOrEqual(MIN_CONTRAST);
    }
  });
});
