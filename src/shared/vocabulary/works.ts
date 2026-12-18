/**
 * Words of the proofread works (spec 10 §3): kinds of work, the generated cover colours and the limits the
 * forms check before the server does. Shared by the dashboard, the public pages and the works module.
 */

/** The kinds of work, in the order they are stored and shown. */
export const WORK_KINDS = ["proofreading", "copy_editing", "fact_checking", "editorial_review"] as const;
export type WorkKind = (typeof WORK_KINDS)[number];

export function isWorkKind(value: string): value is WorkKind {
  return (WORK_KINDS as readonly string[]).includes(value);
}

/** The prototype's six colours for generated covers (hue of `hsl(hue 45% 38%)`). */
export const COVER_HUES = [210, 140, 32, 260, 10, 300] as const;
export type CoverHue = (typeof COVER_HUES)[number];

export const WORK_LIMITS = {
  title: 200,
  author: 120,
  publisher: 120,
  genre: 40,
  note: 160,
  link: 500,
  minYear: 1900,
  maxPages: 5000,
} as const;

export const REVIEW_LIMITS = {
  name: 100,
  role: 80,
  quoteMin: 10,
  quote: 280,
} as const;

export const PROOFREADING_REQUEST_LIMITS = {
  name: 100,
  contactMin: 3,
  contact: 200,
  bookTitle: 200,
  minWords: 100,
  maxWords: 2_000_000,
  note: 1000,
  /** The sample file: PDF or Word, up to 10 MB (R-WORK-03). */
  sampleBytes: 10 * 1024 * 1024,
} as const;

export const SAMPLE_CONTENT_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
] as const;

/** At most this many works and reviews on the About page (spec 10 §2.4). */
export const ABOUT_WORKS_LIMIT = 6;
export const ABOUT_REVIEWS_LIMIT = 6;
