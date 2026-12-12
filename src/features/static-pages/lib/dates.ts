import type { Language } from "@/shared/config/languages";

/** A Kuwait date in the page's language ("Last updated", corrections). Latin digits in Arabic, as on the rest of the site. */
export function pageDate(value: Date | string, language: Language): string {
  return new Intl.DateTimeFormat(language === "ar" ? "ar-KW-u-nu-latn" : "en-US", { dateStyle: "long", timeZone: "Asia/Kuwait" }).format(new Date(value));
}
