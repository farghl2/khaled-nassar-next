import type { SearchableItem, SearchKind, SearchLanguage } from "../../domain/search-document";

/**
 * A content module as search reads it (spec 09 §2.12): the articles module's `ArticlesForSearch` and the
 * story-files module's `StoryFilesForSearch`, wired in the composition root. Read-only.
 */
export interface SearchableContentSource {
  readonly kind: SearchKind;
  /** Items whose row changed after `since`, oldest change first, then by id. */
  changedSince(since: Date, limit: number): Promise<{ sourceId: string; changedAt: Date }[]>;
  /** The item as readers see it in that language; null when it isn't public there. */
  get(sourceId: string, language: SearchLanguage): Promise<SearchableItem | null>;
  /** Every public item in the language, in id order, for re-indexing. */
  listPublic(language: SearchLanguage, afterSourceId: string | null, limit: number): Promise<{ sourceId: string; updatedAt: Date }[]>;
}
