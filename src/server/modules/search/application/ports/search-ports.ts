import type { SearchLanguage } from "../../domain/search-document";

/** Section names for the result rows and the filter (spec 04's public sections). */
export interface SearchSectionNames {
  names(language: SearchLanguage): Promise<Map<string, string>>;
}

export type HitImage = { url: string; width: number; height: number; alt: string | null };

/** Thumbnails for result rows (the media module's summaries). */
export interface SearchHitImages {
  forIds(mediaIds: readonly string[], language: SearchLanguage): Promise<Map<string, HitImage>>;
}

/** Active story files for "Nothing found" (spec 05). */
export interface StoryFileSuggestions {
  active(language: SearchLanguage, limit: number): Promise<{ name: string; path: string }[]>;
}

/** The search log (A-STATS-11, ERD Area 10): the normalised term only. */
export interface SearchQueryLog {
  record(entry: { id: string; term: string; language: SearchLanguage; resultsCount: number; searchedAt: Date }): Promise<void>;
  deleteBefore(cutoff: Date): Promise<number>;
}
