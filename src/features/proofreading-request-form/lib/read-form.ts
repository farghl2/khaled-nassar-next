import type { RequestPayload } from "./request-client";

const text = (data: FormData, name: string) => String(data.get(name) ?? "").trim();
const optionalText = (data: FormData, name: string) => text(data, name) || null;

/** The payload from the form's fields (native inputs, no form library: spec 09 §2.14). */
export function readRequestForm(data: FormData, language: "ar" | "en"): RequestPayload {
  const words = text(data, "wordCount").replace(/[^\d]/g, "");
  const bookLanguage = text(data, "bookLanguage");
  return {
    name: text(data, "name"),
    contact: text(data, "contact"),
    bookTitle: text(data, "bookTitle"),
    bookLanguage: bookLanguage === "en" || bookLanguage === "ar" ? bookLanguage : language,
    kinds: data.getAll("kinds").map(String),
    wordCount: words ? Number(words) : null,
    deadline: optionalText(data, "deadline"),
    note: optionalText(data, "note"),
    language,
    website: text(data, "website"),
  };
}

/** Today in Kuwait as yyyy-mm-dd: the earliest deadline the server accepts. */
export function kuwaitToday(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kuwait", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}
