import type { Language } from "@/shared/config/languages";
import { localeOf } from "@/shared/config/languages";

/** Dates in Kuwait time with Latin digits (R-LANG-04). */
export function formatDateTime(iso: string, language: Language): string {
  return new Intl.DateTimeFormat(localeOf(language), { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Kuwait" }).format(new Date(iso));
}

export function formatDate(iso: string, language: Language): string {
  return new Intl.DateTimeFormat(localeOf(language), { dateStyle: "medium", timeZone: "Asia/Kuwait" }).format(new Date(iso));
}
