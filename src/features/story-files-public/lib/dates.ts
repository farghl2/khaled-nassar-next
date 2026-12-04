import type { Language } from "@/shared/config/languages";

/** A Kuwait date in the page's language, from an ISO instant or a YYYY-MM-DD day. */
export function siteDate(value: string, language: Language): string {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00+03:00`) : new Date(value);
  return new Intl.DateTimeFormat(language === "ar" ? "ar-KW-u-nu-latn" : "en-US", { dateStyle: "medium", timeZone: "Asia/Kuwait" }).format(date);
}
