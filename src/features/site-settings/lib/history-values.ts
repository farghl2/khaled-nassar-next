import { isHexColour } from "@/shared/vocabulary/brand-colour";

/** How one changed field's value is shown in the history, old and new side by side. */
export type ShownValue =
  | { kind: "empty" }
  | { kind: "colour"; hex: string }
  | { kind: "bilingual"; ar: string; en: string }
  | { kind: "text"; text: string }
  /** A menu, the home blocks or the accounts: one row each, in order; `name` is a built-in key to translate. */
  | { kind: "list"; items: ListedItem[] };

export type ListedItem = { name: string; detail: string | null; hidden: boolean };

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

const arabicOf = (value: unknown) => (isRecord(value) ? text(value.ar) || text(value.en) : "");

/** A menu item or home block: its own label, else its built-in key, link or id. About's experience and awards: role or name with the years. */
function listedItem(item: unknown): ListedItem {
  if (!isRecord(item)) return { name: String(item), detail: null, hidden: false };
  if (isRecord(item.role)) {
    const years = item.toYear === null ? `${String(item.fromYear)} –` : `${String(item.fromYear)} – ${String(item.toYear)}`;
    return { name: arabicOf(item.role), detail: [arabicOf(item.organisation), years].filter(Boolean).join(" · "), hidden: false };
  }
  if (isRecord(item.name) && typeof item.year === "number") return { name: arabicOf(item.name), detail: String(item.year), hidden: false };
  const label = isRecord(item.label) ? text(item.label.ar) || text(item.label.en) : "";
  const name = label || text(item.key) || text(item.url) || text(item.id);
  return { name, detail: label && text(item.key) ? text(item.key) : null, hidden: item.visible === false };
}

/** The accounts: each network with its link, hidden when switched off. */
function listedAccounts(accounts: Record<string, unknown>): ListedItem[] {
  return Object.entries(accounts).map(([network, account]) => ({
    name: network,
    detail: isRecord(account) ? text(account.url) || null : null,
    hidden: isRecord(account) && account.visible === false,
  }));
}

const isAccounts = (value: Record<string, unknown>) => Object.values(value).length > 0 && Object.values(value).every((entry) => isRecord(entry) && "url" in entry && "visible" in entry);

/** Text of a paragraph block (About's long bio). */
const paragraphText = (block: unknown) => (isRecord(block) && Array.isArray(block.content) ? block.content.map((run) => (isRecord(run) && typeof run.text === "string" ? run.text : "")).join("").trim() : "");

/**
 * A list per language (About's specialities, selected articles, long bio) as one line per language:
 * words joined by " · ", paragraphs by a line break. null for anything else.
 */
function perLanguageText(value: unknown): { ar: string; en: string } | null {
  if (!isRecord(value) || Object.keys(value).length !== 2 || !Array.isArray(value.ar) || !Array.isArray(value.en)) return null;
  const join = (items: unknown[]) => (items.every((item) => typeof item === "string") ? items.join(" · ") : items.map(paragraphText).filter(Boolean).join("\n"));
  return { ar: join(value.ar), en: join(value.en) };
}

export function shownValue(value: unknown): ShownValue {
  if (value === null || value === undefined || value === "") return { kind: "empty" };
  if (typeof value === "string") return isHexColour(value) ? { kind: "colour", hex: value } : { kind: "text", text: value };
  if (typeof value === "number" || typeof value === "boolean") return { kind: "text", text: String(value) };
  if (typeof value === "object" && !Array.isArray(value) && "ar" in value && "en" in value && Object.keys(value).length === 2) {
    const { ar, en } = value as { ar: unknown; en: unknown };
    if (typeof ar === "string" && typeof en === "string") return ar === "" && en === "" ? { kind: "empty" } : { kind: "bilingual", ar, en };
  }
  const perLanguage = perLanguageText(value);
  if (perLanguage) return perLanguage.ar === "" && perLanguage.en === "" ? { kind: "empty" } : { kind: "bilingual", ...perLanguage };
  if (Array.isArray(value) && value.length > 0 && value.every(isRecord)) return { kind: "list", items: value.map(listedItem) };
  if (isRecord(value) && isAccounts(value)) return { kind: "list", items: listedAccounts(value) };
  return { kind: "text", text: JSON.stringify(value) };
}

export const formatWhen = (iso: string, language: "ar" | "en") =>
  new Intl.DateTimeFormat(language === "en" ? "en-US" : "ar-KW-u-nu-latn", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kuwait" }).format(new Date(iso));
