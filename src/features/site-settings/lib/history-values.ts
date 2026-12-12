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

/** A menu item or home block: its own label, else its built-in key, link or id. */
function listedItem(item: unknown): ListedItem {
  if (!isRecord(item)) return { name: String(item), detail: null, hidden: false };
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

export function shownValue(value: unknown): ShownValue {
  if (value === null || value === undefined || value === "") return { kind: "empty" };
  if (typeof value === "string") return isHexColour(value) ? { kind: "colour", hex: value } : { kind: "text", text: value };
  if (typeof value === "number" || typeof value === "boolean") return { kind: "text", text: String(value) };
  if (typeof value === "object" && !Array.isArray(value) && "ar" in value && "en" in value && Object.keys(value).length === 2) {
    const { ar, en } = value as { ar: unknown; en: unknown };
    if (typeof ar === "string" && typeof en === "string") return ar === "" && en === "" ? { kind: "empty" } : { kind: "bilingual", ar, en };
  }
  if (Array.isArray(value) && value.length > 0 && value.every(isRecord)) return { kind: "list", items: value.map(listedItem) };
  if (isRecord(value) && isAccounts(value)) return { kind: "list", items: listedAccounts(value) };
  return { kind: "text", text: JSON.stringify(value) };
}

export const formatWhen = (iso: string, language: "ar" | "en") =>
  new Intl.DateTimeFormat(language === "en" ? "en-US" : "ar-KW-u-nu-latn", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kuwait" }).format(new Date(iso));
