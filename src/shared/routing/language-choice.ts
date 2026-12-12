import { isLanguage, type Language } from "@/shared/config/languages";

/** The reader's language choice, kept for a year (R-LANG-02, spec 08 §2.15). */
export const LANGUAGE_COOKIE = "kn_lang";
const ONE_YEAR_SECONDS = 365 * 24 * 60 * 60;

/** The saved choice from the cookie, or null when there is none (then the site's default language applies). */
export function savedLanguageOf(cookieValue: string | undefined): Language | null {
  return cookieValue !== undefined && isLanguage(cookieValue) ? cookieValue : null;
}

/** The `document.cookie` line that saves the choice. */
export function languageCookie(language: Language): string {
  return `${LANGUAGE_COOKIE}=${language}; Path=/; Max-Age=${ONE_YEAR_SECONDS}; SameSite=Lax`;
}

export const otherLanguageOf = (language: Language): Language => (language === "ar" ? "en" : "ar");

/** The same path in another language: `/ar/files?page=2` → `/en/files?page=2`. A path without a language gives that language's home. */
export function pathInLanguage(pathname: string, language: Language): string {
  const [, first, ...rest] = pathname.split("/");
  if (first === undefined || !isLanguage(first)) return `/${language}`;
  const tail = rest.join("/");
  return tail === "" ? `/${language}` : `/${language}/${tail}`;
}
