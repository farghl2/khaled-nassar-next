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

/** What a public page shows of a media item (spec 03 §4; media's GetMediaSummaries). */
export type MediaSummary = {
  id: string;
  url: string;
  width: number;
  height: number;
  altAr: string | null;
  altEn: string | null;
  captionAr: string | null;
  captionEn: string | null;
  credit: string | null;
  dominantColor: string | null;
};

export interface MediaSummaries {
  summaries(mediaIds: readonly string[]): Promise<Map<string, MediaSummary>>;
}

/** Old URLs (spec 03 §2.6): the redirects module, shared with spec 04. */
export interface ArticleRedirects {
  find(path: string): Promise<string | null>;
  add(oldSlug: string, newSlug: string, actorId: string): Promise<void>;
  isReserved(slug: string, currentSlug?: string): Promise<boolean>;
}

/** Names shown in the byline (the access module's staff). */
export interface StaffNames {
  names(userIds: readonly string[]): Promise<Map<string, string>>;
}

/**
 * Refreshes cached public pages after a public change (spec 03 §2.5, F-S03). Expires immediately, so
 * the next reader gets the new version. Never throws: a failed refresh must not undo a saved change.
 */
export interface PublicRefresh {
  refresh(tags: readonly string[]): Promise<{ ok: boolean }>;
}

/**
 * The breaking banner (spec 06 §2.0, the live module). Both calls come after the article change has
 * committed and never throw. `actorId` is null when the system acted (a scheduled publish).
 */
export interface BreakingAnnouncements {
  /** A breaking article went public in that language: the banner shows it (replacing any other). */
  published(input: { articleId: string; language: "ar" | "en"; actorId: string | null }): Promise<void>;
  /** It left the site in that language (unpublished, archived, or no longer breaking): its banner ends. */
  withdrawn(input: { articleId: string; language: "ar" | "en"; actorId: string | null }): Promise<void>;
}

export class NoBreakingAnnouncements implements BreakingAnnouncements {
  async published(): Promise<void> {}
  async withdrawn(): Promise<void> {}
}

/** Secret tokens for preview links: random, and hashed (SHA-256) for storage. */
export interface PreviewTokens {
  random(): string;
  hash(token: string): string;
}

export type CardSize = "landscape" | "portrait";
export type CardInput = { size: CardSize; language: "ar" | "en"; line: string; kicker: string | null; byline: string; link: string };

/** Draws share cards as PNG (A-ART-08, spec 03 §2.7). */
export interface ShareCardRenderer {
  render(input: CardInput): Promise<Buffer>;
}

/** Tells search engines a URL changed (T-AI-05). Does nothing without a key. */
export interface IndexNowClient {
  submit(urls: readonly string[]): Promise<void>;
}

export class NoIndexNow implements IndexNowClient {
  async submit(): Promise<void> {}
}

/** A story file as the article editor shows it (spec 05 §2.12). */
export type StoryFileRef = { id: string; slug: string | null; nameAr: string | null; nameEn: string | null; status: "draft" | "active" | "closed" };

/** What an article page shows of its story files in one language (spec 05 R-ART-06). */
export type ArticleStoryFileContext = {
  partOf: { id: string; slug: string; name: string };
  latest: { day: string; line: string; articleSlug: string | null; isKey: boolean }[];
  isPartOf: { slug: string; name: string }[];
};

/**
 * The story-files module, as the articles module needs it (spec 05 §2.1, §2.12). Resolving refuses
 * unknown ids, more than 3, and closed files not already linked (with the story-files error codes).
 */
export interface ArticleStoryFiles {
  resolve(storyFileIds: readonly string[], keepIds: readonly string[]): Promise<StoryFileRef[]>;
  /** Adds and removes the article's linked timeline events; runs in the caller's transaction. */
  syncTimeline(articleId: string, storyFileIds: readonly string[], actorId: string): Promise<void>;
  /** Names for files already linked (closed ones included). */
  refs(storyFileIds: readonly string[]): Promise<StoryFileRef[]>;
  countActive(): Promise<number>;
  context(articleId: string, storyFileIds: readonly string[], language: "ar" | "en"): Promise<ArticleStoryFileContext | null>;
}

/** No story files: for tests and code paths that don't need them. */
export class NoStoryFiles implements ArticleStoryFiles {
  async resolve(): Promise<StoryFileRef[]> {
    return [];
  }
  async syncTimeline(): Promise<void> {}
  async refs(): Promise<StoryFileRef[]> {
    return [];
  }
  async countActive(): Promise<number> {
    return 0;
  }
  async context(): Promise<ArticleStoryFileContext | null> {
    return null;
  }
}
