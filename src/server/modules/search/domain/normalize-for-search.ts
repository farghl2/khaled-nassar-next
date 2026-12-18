import { normalizeArabic } from "@/server/platform/text/normalize-arabic";

/**
 * Search-only normalisation (spec 09 §2.13, §3.8, ADR 010). Adds what search needs on top of the shared
 * `normalizeArabic`, which stays unchanged so tag keys don't move. Bump the version when a rule changes:
 * documents with an older version are re-indexed by the nightly check.
 */
export const NORMALIZER_VERSION = 1;

const ARABIC_INDIC_DIGITS = /[٠-٩]/g;
const PERSIAN_DIGITS = /[۰-۹]/g;
const PUNCTUATION = /[\p{P}\p{S}]/gu;
const DIACRITICS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g;
const TATWEEL = /\u0640/g;
/** و/ب/ف/ك + "ال" at the start of a word. */
const JOINED_ARTICLE = /^[وبفك]ال/;
const MIN_LEFT = 2;

function stripPrefix(word: string): string {
  if (JOINED_ARTICLE.test(word) && word.length - 3 >= MIN_LEFT) return word.slice(3);
  if (word.startsWith("لل") && word.length - 2 >= MIN_LEFT) return word.slice(2);
  return word;
}

export function normalizeForSearch(text: string): string {
  const prepared = text
    .normalize("NFC")
    .replace(ARABIC_INDIC_DIGITS, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(PERSIAN_DIGITS, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(PUNCTUATION, " ")
    .replace(DIACRITICS, "")
    .replace(TATWEEL, "");
  const words = prepared.split(/\s+/).filter(Boolean).map(stripPrefix);
  return normalizeArabic(words.join(" "));
}
