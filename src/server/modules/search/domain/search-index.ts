import type { IndexedDocument, SearchKind, SearchLanguage, StoredHit } from "./search-document";

export type SearchQuery = {
  words: readonly string[];
  language: SearchLanguage;
  sectionId?: string;
  articleType?: string;
  since?: Date;
  page: number;
  pageSize: number;
};

/** What the nightly check compares with the sources. */
export type IndexedEntry = { sourceId: string; sourceUpdatedAt: Date; normalizerVersion: number };

/**
 * The search index and engine (ADR 010): PostgreSQL full-text in production, simple matching in tests.
 * Raw input never reaches the engine: only words made by `parseSearchTerm`.
 */
export interface SearchIndex {
  upsert(id: string, document: IndexedDocument): Promise<void>;
  /** Removes one language, or both when `language` is left out. */
  remove(kind: SearchKind, sourceId: string, language?: SearchLanguage): Promise<number>;
  /** Every word must match; ranked by relevance, then newest, then id. */
  search(query: SearchQuery): Promise<{ items: StoredHit[]; total: number }>;
  /** Titles close to the term (trigram similarity), for when full-text finds nothing. */
  closeMatches(query: Omit<SearchQuery, "page" | "pageSize" | "words"> & { text: string; limit: number }): Promise<StoredHit[]>;
  entries(kind: SearchKind, language: SearchLanguage): Promise<IndexedEntry[]>;
  watermark(kind: SearchKind): Promise<Date | null>;
  saveWatermark(kind: SearchKind, watermark: Date, ranAt: Date): Promise<void>;
}
