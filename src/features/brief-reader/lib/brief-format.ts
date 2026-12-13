import type { BriefLanguage } from "../types/brief-reader.types";

const MONTHS: Record<BriefLanguage, readonly string[]> = {
  ar: ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"],
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
};

/**
 * A brief's day, "2 ديسمبر 2026" / "December 2, 2026", Latin digits (R-LANG-04). Written out by hand, like
 * the brief's WhatsApp text, so the server and every browser print the same words.
 */
export function formatBriefDay(day: string, language: BriefLanguage): string {
  const [year, month, date] = day.split("-").map(Number) as [number, number, number];
  const name = MONTHS[language][month - 1] ?? "";
  return language === "ar" ? `${date} ${name} ${year}` : `${name} ${date}, ${year}`;
}

/** "07:00" → "7:00" and whether it is morning, for "today's brief comes out at 7:00 in the morning". */
export function clockTime(time: string): { clock: string; period: "morning" | "evening" } {
  const [hours = 0, minutes = 0] = time.split(":").map(Number);
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return { clock: `${hour12}:${String(minutes).padStart(2, "0")}`, period: hours < 12 ? "morning" : "evening" };
}

/** The canonical address of a brief: always the dated page (spec 06 §8.3). */
export function briefPath(language: BriefLanguage, day: string): string {
  return `/${language}/brief/${day}`;
}
