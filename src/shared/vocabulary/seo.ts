/**
 * Search settings rules shared by the SEO form and the server (spec 08 §3.1, `seo` group), so the form
 * shows the same verdict the server enforces.
 */

export const TITLE_PLACEHOLDER = "{title}";

/** The template's own words, without `{title}`, stay under this (spec 08 §3.1). */
export const TITLE_TEMPLATE_MAX = 80;

/** Counters on the SEO screen: outside these ranges is a warning, never an error. */
export const SEO_COUNTERS = {
  homeTitle: { max: 60 },
  homeDescription: { min: 120, max: 160 },
  defaultDescription: { min: 70, max: 160 },
} as const;

/** At most this many extra `sameAs` links (Wikipedia, Wikidata…). */
export const EXTRA_SAME_AS_MAX = 10;

export type TitleTemplateProblem = "missing_title" | "repeated_title" | "unknown_placeholder" | "too_long";

/** null when the template is usable: `{title}` once, no other placeholder, ≤ 80 characters of its own. */
export function titleTemplateProblem(template: string): TitleTemplateProblem | null {
  const placeholders = [...template.matchAll(/\{([^{}]*)\}/g)].map((match) => match[1]);
  const titles = placeholders.filter((name) => name === "title").length;
  if (titles === 0) return "missing_title";
  if (titles > 1) return "repeated_title";
  if (placeholders.length > titles) return "unknown_placeholder";
  if (template.replace(TITLE_PLACEHOLDER, "").length > TITLE_TEMPLATE_MAX) return "too_long";
  return null;
}

/** "Headline · Site": the template with a page's own title in it. */
export function applyTitleTemplate(template: string, title: string): string {
  return template.replace(TITLE_PLACEHOLDER, title);
}

/** Next.js writes `%s` where the page's title goes. */
export function titleTemplateForNext(template: string): string {
  return template.replace(TITLE_PLACEHOLDER, "%s");
}

const META_CONTENT = /content\s*=\s*["']([^"']*)["']/i;
const TXT_RECORD = /^(?:google-site-verification|msvalidate\.01)\s*[=:]\s*(.+)$/i;
const CODE = /^[A-Za-z0-9_\-+=/.]{1,200}$/;

/**
 * The verification code from what the journalist pasted (spec 08 §3.1): the code itself, the whole
 * `<meta>` tag, or the `google-site-verification=…` form. "" when empty; null when it isn't a code.
 */
export function verificationCodeFrom(input: string): string | null {
  const text = input.trim();
  if (text === "") return "";
  const fromMeta = text.startsWith("<") ? META_CONTENT.exec(text)?.[1] : undefined;
  const code = (fromMeta ?? TXT_RECORD.exec(text)?.[1] ?? text).trim();
  return CODE.test(code) ? code : null;
}

/** Which counters are outside their range, for the warnings the save returns. */
export function seoCounterWarnings(value: {
  homeTitle: { ar: string; en: string };
  homeDescription: { ar: string; en: string };
  defaultDescription: { ar: string; en: string };
}): string[] {
  const warnings: string[] = [];
  for (const language of ["ar", "en"] as const) {
    if (value.homeTitle[language].length > SEO_COUNTERS.homeTitle.max) warnings.push(`homeTitle.${language}.long`);
    const home = value.homeDescription[language].length;
    if (home > 0 && (home < SEO_COUNTERS.homeDescription.min || home > SEO_COUNTERS.homeDescription.max)) warnings.push(`homeDescription.${language}.length`);
    const fallback = value.defaultDescription[language].length;
    if (fallback > 0 && (fallback < SEO_COUNTERS.defaultDescription.min || fallback > SEO_COUNTERS.defaultDescription.max)) warnings.push(`defaultDescription.${language}.length`);
  }
  return warnings;
}
