import ar from "@/shared/locales/ar.json";
import en from "@/shared/locales/en.json";

/**
 * Settings search (spec 08 §8.1): a static index in the locale files. Each field has its label and
 * synonyms in both languages, so "شعار" and "logo" both find the logo whatever the dashboard language.
 */
export type SearchField = { screen: string; field: string; label: { ar: string; en: string }; terms: string };
export type SearchHit = { screen: string; field: string; label: string; href: string };

type IndexEntry = { label: string; synonyms: string };
type LocaleIndex = Record<string, Record<string, IndexEntry>>;

function buildIndex(arIndex: LocaleIndex, enIndex: LocaleIndex): SearchField[] {
  return Object.entries(arIndex).flatMap(([screen, fields]) =>
    Object.entries(fields).map(([field, arEntry]) => {
      const enEntry = enIndex[screen]?.[field] ?? arEntry;
      return {
        screen,
        field,
        label: { ar: arEntry.label, en: enEntry.label },
        terms: normalise([arEntry.label, arEntry.synonyms, enEntry.label, enEntry.synonyms].join(" ")),
      };
    }),
  );
}

export const SETTINGS_SEARCH_INDEX: readonly SearchField[] = buildIndex(ar.settings.search.index as LocaleIndex, en.settings.search.index as LocaleIndex);

/** Lower case, no Arabic diacritics or tatweel, one form of alef, ya and ta marbuta. */
export function normalise(text: string): string {
  return text
    .toLowerCase()
    .replace(/[ً-ْـ]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/\s+/g, " ")
    .trim();
}

/** Fields whose labels or synonyms contain every word of the query, in screens the actor can open. */
export function searchSettings(query: string, language: "ar" | "en", screens: ReadonlySet<string>, index: readonly SearchField[] = SETTINGS_SEARCH_INDEX): SearchHit[] {
  const words = normalise(query).split(" ").filter(Boolean);
  if (words.length === 0) return [];
  return index
    .filter((entry) => screens.has(entry.screen) && words.every((word) => entry.terms.includes(word)))
    .map((entry) => ({ screen: entry.screen, field: entry.field, label: entry.label[language], href: `/dashboard/settings/${entry.screen.replace(/_/g, "-")}#field-${entry.field}` }));
}
