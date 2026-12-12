import { applyTitleTemplate, seoCounterWarnings, titleTemplateProblem, verificationCodeFrom } from "@/shared/vocabulary/seo";
import { SEO_DEFAULTS, seoGroup, type SeoValue } from "../groups/seo";
import { ConfirmationMismatchError, TitleTemplateInvalidError } from "../site-settings-errors";

const NOW = new Date("2026-12-12T10:00:00Z");
const SITE_NAMES = { ar: "آخر الأخبار مع خالد نصار", en: "Latest News with Khaled Nassar" };
const check = (value: SeoValue, context: { before?: SeoValue; confirmation?: string } = {}) =>
  seoGroup.check(value, { before: context.before ?? SEO_DEFAULTS, siteNames: SITE_NAMES, now: NOW, ...(context.confirmation !== undefined ? { confirmation: context.confirmation } : {}) });
const withTemplate = (ar: string) => ({ ...SEO_DEFAULTS, titleTemplate: { ar, en: SEO_DEFAULTS.titleTemplate.en } });

describe("title template (spec 08 §3.1)", () => {
  it("needs {title} exactly once and no other placeholder", () => {
    expect(titleTemplateProblem("{title} · Site")).toBeNull();
    expect(titleTemplateProblem("Site")).toBe("missing_title");
    expect(titleTemplateProblem("{title} {title}")).toBe("repeated_title");
    expect(titleTemplateProblem("{title} · {site}")).toBe("unknown_placeholder");
  });

  it("allows 80 characters of its own words and refuses 81", () => {
    expect(titleTemplateProblem(`{title}${"a".repeat(80)}`)).toBeNull();
    expect(titleTemplateProblem(`{title}${"a".repeat(81)}`)).toBe("too_long");
  });

  it("is checked in both languages on save", () => {
    expect(() => check(SEO_DEFAULTS)).not.toThrow();
    expect(() => check(withTemplate("بدون عنوان"))).toThrow(TitleTemplateInvalidError);
  });

  it("puts the page title in its place", () => {
    expect(applyTitleTemplate("{title} · Site", "Headline")).toBe("Headline · Site");
  });
});

describe("hide from search (F-J32)", () => {
  const hidden = { ...SEO_DEFAULTS, hideFromSearch: true };

  it("needs the site name typed in either language to turn on", () => {
    expect(() => check(hidden)).toThrow(ConfirmationMismatchError);
    expect(() => check(hidden, { confirmation: "wrong" })).toThrow(ConfirmationMismatchError);
    expect(() => check(hidden, { confirmation: ` ${SITE_NAMES.ar} ` })).not.toThrow();
    expect(() => check(hidden, { confirmation: SITE_NAMES.en })).not.toThrow();
  });

  it("needs nothing to stay on or to turn off", () => {
    expect(() => check(hidden, { before: hidden })).not.toThrow();
    expect(() => check(SEO_DEFAULTS, { before: hidden })).not.toThrow();
  });
});

describe("verification codes", () => {
  it("keeps only the code from a meta tag, a TXT record or the code itself", () => {
    expect(verificationCodeFrom('<meta name="google-site-verification" content="abc_123-XYZ" />')).toBe("abc_123-XYZ");
    expect(verificationCodeFrom("google-site-verification=abc123")).toBe("abc123");
    expect(verificationCodeFrom("<meta name='msvalidate.01' content='0F1E2D3C' />")).toBe("0F1E2D3C");
    expect(verificationCodeFrom(" 0F1E2D3C ")).toBe("0F1E2D3C");
    expect(verificationCodeFrom("")).toBe("");
  });

  it("refuses anything that isn't a code", () => {
    expect(verificationCodeFrom('"><script>alert(1)</script>')).toBeNull();
    expect(verificationCodeFrom("two words")).toBeNull();
  });
});

describe("counters are warnings, not errors", () => {
  it("warns for a long home title and descriptions outside their ranges", () => {
    const value = { ...SEO_DEFAULTS, homeTitle: { ar: "ع".repeat(61), en: "ok" }, homeDescription: { ar: "قصير", en: "e".repeat(140) }, defaultDescription: { ar: "", en: "e".repeat(161) } };
    expect(seoCounterWarnings(value)).toEqual(["homeTitle.ar.long", "homeDescription.ar.length", "defaultDescription.en.length"]);
    expect(() => check(value)).not.toThrow();
  });
});

describe("summary", () => {
  it("says whether the site is hidden and which engines are verified", () => {
    expect(seoGroup.summary({ ...SEO_DEFAULTS, verification: { google: "abc", bing: "" } })).toEqual({ hiddenFromSearch: false, verifiedGoogle: true, verifiedBing: false });
  });
});
