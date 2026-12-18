import type { ReactNode } from "react";
import type { WorkDto, WorkFieldsDto } from "@/shared/contracts/works.contract";
import { COVER_HUES, type WorkKind } from "@/shared/vocabulary/works";

/** The media picker, passed in by the page (features never import each other, ADR 011). */
export interface WorksSlots {
  renderImagePicker: (props: { open: boolean; onOpenChange: (open: boolean) => void; onSelect: (item: { id: string }) => void }) => ReactNode;
}

export const BILINGUAL_FIELDS = ["title", "author", "publisher", "genre", "note"] as const;
export type BilingualField = (typeof BILINGUAL_FIELDS)[number];

/** The work form's values: text as typed; numbers as text until saved. */
export type WorkValues = Record<`${BilingualField}Ar` | `${BilingualField}En`, string> & {
  year: string;
  bookLanguage: "ar" | "en";
  pages: string;
  kinds: WorkKind[];
  coverMediaId: string | null;
  coverHue: number | null;
  link: string;
  isVisible: boolean;
  isFeatured: boolean;
};

export function emptyWork(now = new Date()): WorkValues {
  const texts = Object.fromEntries(BILINGUAL_FIELDS.flatMap((field) => [[`${field}Ar`, ""], [`${field}En`, ""]])) as Record<`${BilingualField}Ar` | `${BilingualField}En`, string>;
  return { ...texts, year: String(now.getFullYear()), bookLanguage: "ar", pages: "", kinds: ["proofreading"], coverMediaId: null, coverHue: null, link: "", isVisible: true, isFeatured: false };
}

export function workValues(work: WorkDto): WorkValues {
  const texts = Object.fromEntries(BILINGUAL_FIELDS.flatMap((field) => [[`${field}Ar`, work[field].ar], [`${field}En`, work[field].en]])) as Record<`${BilingualField}Ar` | `${BilingualField}En`, string>;
  return { ...texts, year: String(work.year), bookLanguage: work.bookLanguage, pages: work.pages ? String(work.pages) : "", kinds: [...work.kinds], coverMediaId: work.coverMediaId, coverHue: (COVER_HUES as readonly number[]).includes(work.coverHue) ? work.coverHue : null, link: work.link ?? "", isVisible: work.isVisible, isFeatured: work.isFeatured };
}

const toNumber = (value: string) => (value.trim() === "" ? null : Number(value.replace(/[^\d]/g, "")));

/** What the API takes; the server checks the rules and answers with field errors. */
export function workPayload(values: WorkValues): WorkFieldsDto {
  const pair = (field: BilingualField) => ({ ar: values[`${field}Ar`].trim(), en: values[`${field}En`].trim() });
  return {
    title: pair("title"),
    author: pair("author"),
    publisher: pair("publisher"),
    genre: pair("genre"),
    note: pair("note"),
    year: toNumber(values.year) ?? 0,
    bookLanguage: values.bookLanguage,
    pages: toNumber(values.pages),
    kinds: values.kinds,
    coverMediaId: values.coverMediaId,
    coverHue: values.coverHue,
    link: values.link.trim() || null,
    isVisible: values.isVisible,
    isFeatured: values.isFeatured,
  };
}
