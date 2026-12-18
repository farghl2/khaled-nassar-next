/** One item search can find (spec 09 §3.8). Briefs are a kind, but not indexed at launch (§2.2). */
export const SEARCH_KINDS = ["article", "story_file", "brief"] as const;
export type SearchKind = (typeof SEARCH_KINDS)[number];
export type SearchLanguage = "ar" | "en";

/** What a content module gives search for one published item in one language. */
export type SearchableItem = {
  sourceId: string;
  language: SearchLanguage;
  title: string;
  summary: string;
  /** Plain text of the published body; read to build the index, never stored. */
  bodyText: string;
  sectionId: string | null;
  articleType: string | null;
  tagNames: string[];
  publishedAt: Date;
  path: string;
  imageMediaId: string | null;
  /** When the source last changed. */
  updatedAt: Date;
};

/** A row of the index: the item as shown, plus the normalised text the engine weighs. */
export type IndexedDocument = Omit<SearchableItem, "bodyText" | "updatedAt"> & {
  kind: SearchKind;
  sourceUpdatedAt: Date;
  normalizerVersion: number;
  normalized: { title: string; tags: string; summary: string; body: string };
};

/** A document as the engine returns it. */
export type StoredHit = {
  kind: SearchKind;
  sourceId: string;
  title: string;
  summary: string;
  path: string;
  publishedAt: Date;
  articleType: string | null;
  sectionId: string | null;
  imageMediaId: string | null;
};
