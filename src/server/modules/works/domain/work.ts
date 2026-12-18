import { COVER_HUES, WORK_KINDS, WORK_LIMITS, type CoverHue, type WorkKind } from "@/shared/vocabulary/works";
import { bilingual, type BilingualText, type Language } from "./bilingual-text";
import { kuwaitYear } from "./kuwait-day";
import { WorksFieldError } from "./works-errors";

/** What the dashboard form sends for a work (A-WORK-01). */
export type WorkFields = {
  title: Partial<BilingualText>;
  author: Partial<BilingualText>;
  publisher?: Partial<BilingualText>;
  genre?: Partial<BilingualText>;
  year: number;
  bookLanguage: Language;
  pages?: number | null;
  kinds: readonly string[];
  note?: Partial<BilingualText>;
  coverMediaId?: string | null;
  coverHue?: number | null;
  link?: string | null;
  isVisible?: boolean;
  isFeatured?: boolean;
};

export type WorkProps = {
  id: string;
  title: BilingualText;
  author: BilingualText;
  publisher: BilingualText;
  genre: BilingualText;
  year: number;
  bookLanguage: Language;
  pages: number | null;
  kinds: WorkKind[];
  note: BilingualText;
  coverMediaId: string | null;
  coverHue: CoverHue;
  link: string | null;
  isVisible: boolean;
  isFeatured: boolean;
  position: number;
  createdBy: string | null;
  createdAt: Date;
  updatedAt: Date;
};

/** structured data role per kind (T-AI-02, spec 10 §3.1). */
export const KIND_ROLE: Record<WorkKind, "editor" | "contributor"> = {
  proofreading: "contributor",
  copy_editing: "editor",
  fact_checking: "contributor",
  editorial_review: "editor",
};

export function rolesFor(kinds: readonly WorkKind[]): ("editor" | "contributor")[] {
  return (["editor", "contributor"] as const).filter((role) => kinds.some((kind) => KIND_ROLE[kind] === role));
}

/** A stable colour from the title, so neighbouring covers differ without anyone choosing. */
export function hueFromTitle(title: string): CoverHue {
  let hash = 0;
  for (const char of title) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) >>> 0;
  return COVER_HUES[hash % COVER_HUES.length] ?? COVER_HUES[0];
}

function limited(field: string, text: BilingualText, max: number): BilingualText {
  for (const language of ["ar", "en"] as const) {
    if (text[language].length > max) throw new WorksFieldError(`${field}.${language}`, "too_long");
  }
  return text;
}

function requiredIn(field: string, text: BilingualText, language: Language, max: number): BilingualText {
  if (text[language] === "") throw new WorksFieldError(`${field}.${language}`, "required");
  return limited(field, text, max);
}

export function cleanKinds(field: string, kinds: readonly string[]): WorkKind[] {
  const chosen = new Set(kinds);
  if ([...chosen].some((kind) => !(WORK_KINDS as readonly string[]).includes(kind))) throw new WorksFieldError(field, "invalid");
  const ordered = WORK_KINDS.filter((kind) => chosen.has(kind));
  if (ordered.length === 0) throw new WorksFieldError(field, "required");
  return ordered;
}

/** Empty, or an https URL; http is upgraded (spec 10 §3.1). */
function cleanLink(value: string | null | undefined): string | null {
  const text = (value ?? "").trim();
  if (text === "") return null;
  if (text.length > WORK_LIMITS.link) throw new WorksFieldError("link", "too_long");
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    throw new WorksFieldError("link", "invalid");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new WorksFieldError("link", "invalid");
  url.protocol = "https:";
  return url.toString();
}

function checkedFields(fields: WorkFields, now: Date) {
  const title = requiredIn("title", bilingual(fields.title), fields.bookLanguage, WORK_LIMITS.title);
  const author = requiredIn("author", bilingual(fields.author), fields.bookLanguage, WORK_LIMITS.author);
  const year = fields.year;
  if (!Number.isInteger(year) || year < WORK_LIMITS.minYear || year > kuwaitYear(now) + 1) throw new WorksFieldError("year", "invalid");
  const pages = fields.pages ?? null;
  if (pages !== null && (!Number.isInteger(pages) || pages < 1 || pages > WORK_LIMITS.maxPages)) throw new WorksFieldError("pages", "invalid");
  const hue = fields.coverHue ?? hueFromTitle(title[fields.bookLanguage]);
  if (!(COVER_HUES as readonly number[]).includes(hue)) throw new WorksFieldError("coverHue", "invalid");
  return {
    title,
    author,
    publisher: limited("publisher", bilingual(fields.publisher), WORK_LIMITS.publisher),
    genre: limited("genre", bilingual(fields.genre), WORK_LIMITS.genre),
    year,
    bookLanguage: fields.bookLanguage,
    pages,
    kinds: cleanKinds("kinds", fields.kinds),
    note: limited("note", bilingual(fields.note), WORK_LIMITS.note),
    coverMediaId: fields.coverMediaId ?? null,
    coverHue: hue as CoverHue,
    link: cleanLink(fields.link),
  };
}

/** A book the journalist proofread or edited (R-WORK-01, A-WORK-01, spec 10 §3.1). */
export class Work {
  private constructor(public props: WorkProps) {}

  static create(input: { id: string; fields: WorkFields; position: number; createdBy: string | null; now: Date }): Work {
    return new Work({
      id: input.id,
      ...checkedFields(input.fields, input.now),
      isVisible: input.fields.isVisible ?? true,
      isFeatured: input.fields.isFeatured ?? false,
      position: input.position,
      createdBy: input.createdBy,
      createdAt: input.now,
      updatedAt: input.now,
    });
  }

  static restore(props: WorkProps): Work {
    return new Work({ ...props });
  }

  get id(): string {
    return this.props.id;
  }

  /** The whole form saved again. */
  update(fields: WorkFields, now: Date): void {
    this.props = {
      ...this.props,
      ...checkedFields(fields, now),
      isVisible: fields.isVisible ?? this.props.isVisible,
      isFeatured: fields.isFeatured ?? this.props.isFeatured,
      updatedAt: now,
    };
  }

  /** The list's switches (optimistic in the dashboard, Rule 4). */
  setFlags(flags: { isVisible?: boolean; isFeatured?: boolean }, now: Date): void {
    if (flags.isVisible !== undefined) this.props.isVisible = flags.isVisible;
    if (flags.isFeatured !== undefined) this.props.isFeatured = flags.isFeatured;
    this.props.updatedAt = now;
  }
}
