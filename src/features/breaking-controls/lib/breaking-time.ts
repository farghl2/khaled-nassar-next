/** Time wording of the banner screens (spec 06 §8.2). Pure, so the server and tests agree. */

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;

/** "Ends in 5 hours" from 1 hour, minutes below (rounded up, at least 1). */
export function timeLeft(endsAt: string, now: number): { unit: "hours" | "minutes"; count: number } {
  const ms = Math.max(0, Date.parse(endsAt) - now);
  if (ms >= HOUR_MS) return { unit: "hours", count: Math.round(ms / HOUR_MS) };
  return { unit: "minutes", count: Math.max(1, Math.ceil(ms / MINUTE_MS)) };
}

/** Still on at `now`? The screen checks again with its own clock between refetches. */
export function isOnAt(alert: { isActive: boolean; endsAt: string }, now: number | null): boolean {
  return alert.isActive && (now === null || Date.parse(alert.endsAt) > now);
}

/** "13 Dec, 09:00" in Kuwait time, Latin digits (Rule 10). */
export function kuwaitTime(iso: string, language: "ar" | "en"): string {
  return new Intl.DateTimeFormat(language === "ar" ? "ar-KW-u-nu-latn" : "en-GB", { timeZone: "Asia/Kuwait", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
}
