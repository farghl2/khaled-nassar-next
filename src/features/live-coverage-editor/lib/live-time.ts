/** Time wording of the live screens: Kuwait time, Latin digits (Rule 10). Pure, so tests and the server agree. */

/** "11:42" for an update's time. */
export function liveClock(iso: string, language: "ar" | "en"): string {
  return new Intl.DateTimeFormat(language === "ar" ? "ar-KW-u-nu-latn" : "en-GB", { timeZone: "Asia/Kuwait", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
}

/** "13 Dec, 09:00" for when a coverage started. */
export function liveDateTime(iso: string, language: "ar" | "en"): string {
  return new Intl.DateTimeFormat(language === "ar" ? "ar-KW-u-nu-latn" : "en-GB", { timeZone: "Asia/Kuwait", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
}

/** Text lengths, as the API checks them (spec 06 §3.2). */
export const LIVE_LIMITS = { title: 120, pinnedSummary: 600, text: 1500 } as const;
