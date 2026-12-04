/**
 * Text normalisation for matching names and search (ADR 010): alef and hamza forms become a bare alef,
 * ta marbuta becomes ha, alef maqsura becomes ya, diacritics and tatweel go, the definite article
 * "ال" is dropped from the start of each word, Latin text is lowercased and spaces are collapsed.
 * Shared by every module that matches Arabic text (tags, articles' search column).
 */
const DIACRITICS = /[ؐ-ًؚ-ٰٟۖ-ۭ]/g;
const TATWEEL = /ـ/g;

export function normalizeArabic(text: string): string {
  return text
    .normalize("NFC")
    .replace(DIACRITICS, "")
    .replace(TATWEEL, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => (word.length > 3 && word.startsWith("ال") ? word.slice(2) : word))
    .join(" ");
}

/** The key two names are compared by: normalised Arabic, or trimmed lowercased English. */
export function nameKey(language: "ar" | "en", name: string): string {
  return language === "ar" ? normalizeArabic(name) : name.trim().split(/\s+/).join(" ").toLowerCase();
}
