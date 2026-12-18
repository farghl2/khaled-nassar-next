// Public surface of the search module (spec 09 §2.1, §2.2, §2.12; ADR 010). There is no public search API:
// the search page calls SearchContent through the composition root (ADR 001).
export { IndexSearchDocument } from "./application/index-search-document.use-case";
export { ReindexSearch, type ReindexCounts } from "./application/reindex-search.use-case";
export { PurgeOldSearchQueries, RecordSearch } from "./application/record-search.use-case";
export { SearchContent, type SearchContentInput, type SearchContentResult, type SearchHit } from "./application/search-content.use-case";
export { SyncSearchIndex, type SyncCounts } from "./application/sync-search-index.use-case";
export type { SearchableContentSource } from "./application/ports/searchable-content-source";
export type { HitImage, SearchHitImages, SearchQueryLog, SearchSectionNames, StoryFileSuggestions } from "./application/ports/search-ports";
export { NORMALIZER_VERSION, normalizeForSearch } from "./domain/normalize-for-search";
export type { SearchableItem, SearchKind, SearchLanguage } from "./domain/search-document";
export { MAX_SEARCH_PAGE, SEARCH_PAGE_SIZE, SEARCH_PERIODS, type SearchPeriod } from "./domain/search-filters";
export { SearchTermTooShortError } from "./domain/search-term";
export { PostgresSearchIndex } from "./infrastructure/postgres-search-index";
export { PrismaSearchQueryLog } from "./infrastructure/prisma-search-query-log";
