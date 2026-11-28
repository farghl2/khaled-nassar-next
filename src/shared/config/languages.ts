/** Site languages (R-LANG-*). Arabic is the default; routes are /ar/… and /en/…. */
export const LANGUAGES = ["ar", "en"] as const;

export type Language = (typeof LANGUAGES)[number];

export const DEFAULT_LANGUAGE: Language = "ar";

export function isLanguage(value: string): value is Language {
  return (LANGUAGES as readonly string[]).includes(value);
}

export function directionOf(language: Language): "rtl" | "ltr" {
  return language === "ar" ? "rtl" : "ltr";
}

/** BCP 47 locale used for dates and numbers. Latin digits in both languages (CLAUDE.md Rule 10). */
export function localeOf(language: Language): string {
  return language === "ar" ? "ar-KW-u-nu-latn" : "en-US";
}
