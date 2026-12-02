import type { Section } from "./section";

/** Where sections are stored (spec 04 §4). Prisma implementation in infrastructure/. */
export interface SectionRepository {
  findById(id: string): Promise<Section | null>;
  /** Live or deleted; callers check `isLive`. */
  findBySlug(slug: string): Promise<Section | null>;
  /** Live sections ordered by menu position, then English name. */
  findLive(): Promise<Section[]>;
  /** True when any section row, live or deleted, has this slug. */
  slugExists(slug: string, excludeId?: string): Promise<boolean>;
  /** The id of a live section with this name key, other than `excludeId`. */
  findLiveIdByNameKey(language: "ar" | "en", key: string, excludeId?: string): Promise<string | null>;
  nextMenuPosition(): Promise<number>;
  save(section: Section): Promise<void>;
  /** Saves the positions of several sections in one statement batch. */
  saveOrder(sections: readonly Section[]): Promise<void>;
}
