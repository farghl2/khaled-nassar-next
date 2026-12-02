import type { Tag } from "./tag";

/** Where tags are stored (spec 04 §4). Prisma implementation in infrastructure/. */
export interface TagRepository {
  findById(id: string): Promise<Tag | null>;
  /** Every row with one of these ids (live, merged or deleted). */
  findByIds(ids: readonly string[]): Promise<Tag[]>;
  findBySlug(slug: string): Promise<Tag | null>;
  slugExists(slug: string, excludeId?: string): Promise<boolean>;
  findLiveIdByNameKey(language: "ar" | "en", key: string, excludeId?: string): Promise<string | null>;
  save(tag: Tag): Promise<void>;
}
