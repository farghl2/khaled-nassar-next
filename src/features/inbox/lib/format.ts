/** Inbox times in Kuwait time: "18 Dec, 10:07" (spec 09 §8). */
export function inboxTime(value: string, language: string): string {
  return new Intl.DateTimeFormat(language === "ar" ? "ar-KW-u-nu-latn" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kuwait" }).format(new Date(value));
}
