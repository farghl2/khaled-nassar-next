import { ArticleContentInvalidError } from "./article-errors";
import { blockTexts, validateBody, type BodyBlock } from "./body-blocks";

/**
 * The text of one language version as it is being written (spec 03 §3.3, §3.5). Readers never see it:
 * they see the published revision's snapshot of it.
 */
export type Language = "ar" | "en";
export const LANGUAGES: readonly Language[] = ["ar", "en"];

export type Source = { description: string; url: string | null };

export type WorkingCopy = {
  title: string;
  subheadline: string | null;
  whatHappened: string[];
  body: BodyBlock[];
  sources: Source[];
  metaTitle: string | null;
  metaDescription: string | null;
};

export type WorkingCopyPatch = Partial<WorkingCopy>;

export const LIMITS = {
  title: 120,
  subheadline: 200,
  whatHappenedPoints: 4,
  point: 240,
  sources: 30,
  sourceDescription: 300,
  metaTitle: 70,
  metaDescription: 300,
  cardLine: 120,
} as const;

export const EMPTY_COPY: WorkingCopy = {
  title: "",
  subheadline: null,
  whatHappened: [],
  body: [],
  sources: [],
  metaTitle: null,
  metaDescription: null,
};

/** Trims; an empty string becomes null; longer than max → error on that field. */
export function optionalText(value: string | null | undefined, max: number, field: string): string | null {
  if (value === undefined || value === null) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > max) throw new ArticleContentInvalidError(field, "too_long");
  return trimmed;
}

function cleanPoints(points: readonly string[]): string[] {
  const kept = points.map((point) => point.trim()).filter(Boolean);
  if (kept.length > LIMITS.whatHappenedPoints) throw new ArticleContentInvalidError("whatHappened", "too_many");
  kept.forEach((point, index) => {
    if (point.length > LIMITS.point) throw new ArticleContentInvalidError(`whatHappened.${index}`, "too_long");
  });
  return kept;
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

function cleanSources(sources: readonly Source[]): Source[] {
  if (sources.length > LIMITS.sources) throw new ArticleContentInvalidError("sources", "too_many");
  return sources
    .map((source) => ({ description: source.description.trim(), url: source.url?.trim() || null }))
    .filter((source) => source.description || source.url)
    .map((source, index) => {
      if (!source.description) throw new ArticleContentInvalidError(`sources.${index}.description`, "required");
      if (source.description.length > LIMITS.sourceDescription) {
        throw new ArticleContentInvalidError(`sources.${index}.description`, "too_long");
      }
      if (source.url && !isHttpUrl(source.url)) throw new ArticleContentInvalidError(`sources.${index}.url`, "invalid");
      return source;
    });
}

/** Applies a patch to a copy and checks every rule; returns a new copy. */
export function applyPatch(current: WorkingCopy, patch: WorkingCopyPatch): WorkingCopy {
  const next: WorkingCopy = { ...current };
  if (patch.title !== undefined) {
    const title = patch.title.trim();
    if (title.length > LIMITS.title) throw new ArticleContentInvalidError("title", "too_long");
    next.title = title;
  }
  if (patch.subheadline !== undefined) next.subheadline = optionalText(patch.subheadline, LIMITS.subheadline, "subheadline");
  if (patch.whatHappened !== undefined) next.whatHappened = cleanPoints(patch.whatHappened);
  if (patch.body !== undefined) {
    validateBody(patch.body);
    next.body = [...patch.body];
  }
  if (patch.sources !== undefined) next.sources = cleanSources(patch.sources);
  if (patch.metaTitle !== undefined) next.metaTitle = optionalText(patch.metaTitle, LIMITS.metaTitle, "metaTitle");
  if (patch.metaDescription !== undefined) {
    next.metaDescription = optionalText(patch.metaDescription, LIMITS.metaDescription, "metaDescription");
  }
  return next;
}

const WORDS_PER_MINUTE: Record<Language, number> = { ar: 180, en: 230 };

export function countWords(copy: WorkingCopy): number {
  const texts = [
    copy.title,
    copy.subheadline ?? "",
    ...copy.whatHappened,
    ...blockTexts(copy.body),
    ...copy.sources.map((source) => source.description),
  ];
  return texts.reduce((total, text) => total + text.split(/\s+/).filter(Boolean).length, 0);
}

/** Reading time (spec 03 §3.5): Arabic 180 words a minute, English 230, at least 1 minute. */
export function readingMinutes(wordCount: number, language: Language): number {
  return Math.max(1, Math.round(wordCount / WORDS_PER_MINUTE[language]));
}

/** Cuts at max characters on a word boundary. */
export function cutOnWord(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > 0 ? cut.slice(0, lastSpace) : cut).trim();
}

/** Prefills shown as placeholders (spec 03 §3.5); stored only when typed. */
export function prefill(copy: WorkingCopy): { metaTitle: string; metaDescription: string } {
  const description = copy.subheadline ?? copy.whatHappened.join(" ");
  return { metaTitle: copy.title, metaDescription: cutOnWord(description, 160) };
}
