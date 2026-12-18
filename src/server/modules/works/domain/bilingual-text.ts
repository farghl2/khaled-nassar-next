/** "ar" | "en": server layers don't import shared/config (ADR 011). */
export type Language = "ar" | "en";

/** A text in Arabic and English, each trimmed; an empty one is missing (spec 10 §3.1). */
export type BilingualText = { ar: string; en: string };

export const EMPTY_TEXT: BilingualText = { ar: "", en: "" };

export function bilingual(input: Partial<BilingualText> | null | undefined): BilingualText {
  return { ar: (input?.ar ?? "").trim(), en: (input?.en ?? "").trim() };
}

export function hasAny(text: BilingualText): boolean {
  return text.ar !== "" || text.en !== "";
}

/** The text a page shows: its own language when filled, else the other one, with the language used. */
export type ShownText = { text: string; language: Language };

export function shownIn(text: BilingualText, language: Language, fallback: Language = language === "ar" ? "en" : "ar"): ShownText | null {
  if (text[language] !== "") return { text: text[language], language };
  if (text[fallback] !== "") return { text: text[fallback], language: fallback };
  return null;
}

/** For storage: an empty text becomes null. */
export function orNull(text: string): string | null {
  return text === "" ? null : text;
}
