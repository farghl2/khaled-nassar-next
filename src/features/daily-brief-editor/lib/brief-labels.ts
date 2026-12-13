const MONTHS = {
  ar: ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"],
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
} as const;

/** "2 ديسمبر 2026" / "December 2, 2026" in the dashboard's language, Latin digits (R-LANG-04). */
export function kuwaitDay(day: string, ui: string): string {
  const [year, month, date] = day.split("-").map(Number) as [number, number, number];
  const names = ui === "en" ? MONTHS.en : MONTHS.ar;
  const name = names[month - 1] ?? "";
  return ui === "en" ? `${name} ${date}, ${year}` : `${date} ${name} ${year}`;
}

/** The editor's title: "موجز 2 ديسمبر 2026 · عربي". */
export function briefDayLabel(day: string, language: "ar" | "en", ui: string): string {
  const languageName = ui === "en" ? (language === "ar" ? "Arabic" : "English") : language === "ar" ? "عربي" : "إنجليزي";
  return ui === "en" ? `Brief · ${kuwaitDay(day, ui)} · ${languageName}` : `موجز ${kuwaitDay(day, ui)} · ${languageName}`;
}
