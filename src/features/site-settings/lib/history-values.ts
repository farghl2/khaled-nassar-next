import { isHexColour } from "@/shared/vocabulary/brand-colour";

/** How one changed field's value is shown in the history, old and new side by side. */
export type ShownValue =
  | { kind: "empty" }
  | { kind: "colour"; hex: string }
  | { kind: "bilingual"; ar: string; en: string }
  | { kind: "text"; text: string };

export function shownValue(value: unknown): ShownValue {
  if (value === null || value === undefined || value === "") return { kind: "empty" };
  if (typeof value === "string") return isHexColour(value) ? { kind: "colour", hex: value } : { kind: "text", text: value };
  if (typeof value === "number" || typeof value === "boolean") return { kind: "text", text: String(value) };
  if (typeof value === "object" && !Array.isArray(value) && "ar" in value && "en" in value && Object.keys(value).length === 2) {
    const { ar, en } = value as { ar: unknown; en: unknown };
    if (typeof ar === "string" && typeof en === "string") return ar === "" && en === "" ? { kind: "empty" } : { kind: "bilingual", ar, en };
  }
  return { kind: "text", text: JSON.stringify(value) };
}

export const formatWhen = (iso: string, language: "ar" | "en") =>
  new Intl.DateTimeFormat(language === "en" ? "en-US" : "ar-KW-u-nu-latn", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kuwait" }).format(new Date(iso));
