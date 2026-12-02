import type { Tag, TagKind } from "./tag";

/** `q` is already normalised (normalizeArabic); it matches name keys and the slug. */
export type TagListFilter = { q?: string; kind?: TagKind };
export type TagPageRequest = TagListFilter & { sort: "name" | "newest"; page: number; pageSize: number };
export type TagSuggestionMatch = { tag: Tag; startsWord: boolean; similarity: number };

/** Where tags are stored (spec 04 §4). Prisma implementation in infrastructure/. */
export interface TagRepository {
  findById(id: string): Promise<Tag | null>;
  /** Every row with one of these ids (live, merged or deleted). */
  findByIds(ids: readonly string[]): Promise<Tag[]>;
  findBySlug(slug: string): Promise<Tag | null>;
  slugExists(slug: string, excludeId?: string): Promise<boolean>;
  findLiveIdByNameKey(language: "ar" | "en", key: string, excludeId?: string): Promise<string | null>;
  save(tag: Tag): Promise<void>;
  /** Tags merged earlier into `fromId` now point to `toId`, so merges never chain (spec 04 §3.4). */
  repointMerged(fromId: string, toId: string): Promise<void>;
  /** Live tags, one page, sorted in the database. */
  listLive(request: TagPageRequest): Promise<{ items: Tag[]; total: number }>;
  /** Every live tag matching the filter (at most 5,000), for sorting by usage in the use case. */
  findAllLive(filter: TagListFilter): Promise<Tag[]>;
  /** Live tags whose words start with `q`, or that are similar to it (trigram ≥ 0.3), best first. */
  suggest(q: string, limit: number, excludeIds: readonly string[]): Promise<TagSuggestionMatch[]>;
}
