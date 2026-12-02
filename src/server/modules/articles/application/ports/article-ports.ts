/**
 * Ports the articles use cases need from other modules and outside services (spec 03 §4).
 * Modules never import each other's layers: the composition root builds adapters from their index.ts.
 */
export type SectionRef = { id: string; slug: string; nameAr: string; nameEn: string };
export type TagRef = { id: string; slug: string; kind: string; nameAr: string; nameEn: string; wikidataId: string | null };

export interface ArticleTaxonomy {
  /** Null for an unknown or deleted section. */
  findSection(sectionId: string): Promise<SectionRef | null>;
  /** Merged ids come back as the kept tag; unknown or deleted ids are listed in `missingIds`. */
  resolveTags(tagIds: readonly string[]): Promise<{ tags: TagRef[]; missingIds: string[] }>;
  /** Live sections in menu order, for the editor's section choices. */
  listSections(): Promise<SectionRef[]>;
}

export type MediaCheck = { ok: true; warnings: string[] } | { ok: false; reason: "not_found" | "not_ready" | "wrong_kind" };

export interface MediaGateway {
  check(mediaId: string, kind: "image" | "audio" | "document", use?: string): Promise<MediaCheck>;
  recordUsage(ownerType: string, ownerId: string, role: string, mediaIds: readonly string[]): Promise<void>;
}

/** Platform views in the last 7 days (T-DATA-01). Empty until the analytics spec (11). */
export interface ArticleViews {
  lastSevenDays(articleIds: readonly string[]): Promise<Map<string, number>>;
}

export class NoArticleViews implements ArticleViews {
  async lastSevenDays(): Promise<Map<string, number>> {
    return new Map();
  }
}

/**
 * Is a slug taken by another article, or reserved by a redirect from an old article URL?
 * Slice 2 checks articles only; the redirects module adds the reserved check (spec 03 §2.6).
 */
export interface SlugAvailability {
  isTaken(slug: string, excludeArticleId?: string): Promise<boolean>;
}
