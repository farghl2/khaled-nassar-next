import type { LinkedArticleFacts } from "../../domain/timeline";

/**
 * What the story-files use cases need from other modules and outside services (spec 05 §4).
 * Modules never import each other's layers: the composition root builds these from their index.ts.
 */

export type MediaCheck = { ok: true; warnings: string[] } | { ok: false; reason: "not_found" | "not_ready" | "wrong_kind" };

/** A ready public image as pages show it (media's GetMediaSummaries). */
export type ImageSummary = {
  id: string;
  url: string;
  width: number;
  height: number;
  altAr: string | null;
  altEn: string | null;
  credit: string | null;
  dominantColor: string | null;
};

export interface StoryFileMedia {
  /** Is this an image that is ready to use as a featured image? */
  checkImage(mediaId: string): Promise<MediaCheck>;
  /** Replaces the file's `featured_image` usage rows (empty list removes them). */
  recordImage(storyFileId: string, mediaIds: readonly string[]): Promise<void>;
  summaries(mediaIds: readonly string[]): Promise<Map<string, ImageSummary>>;
}

/** Old file URLs, in the redirects module (kind "files", both languages). */
export interface StoryFileRedirects {
  add(oldSlug: string, newSlug: string, actorId: string): Promise<void>;
  /** True when the slug redirects somewhere other than `currentSlug` (the file's own path). */
  isReserved(slug: string, currentSlug?: string): Promise<boolean>;
  /** Where an old path goes now, or null. */
  find(path: string): Promise<string | null>;
}

/**
 * The articles module's answers about the articles linked to files (spec 05 §2.1, §2.12). The link table
 * `article_story_file` belongs to the articles module.
 */
export interface LinkedArticles {
  /** Facts about the given articles; unknown ids are left out. */
  facts(articleIds: readonly string[]): Promise<Map<string, LinkedArticleFacts>>;
  /** The articles linked to each file, in no particular order. */
  linkedArticleIds(storyFileIds: readonly string[]): Promise<Map<string, string[]>>;
  /** Removes every article's link to a file (deleting a draft). Runs in the caller's transaction. */
  removeAllLinks(storyFileId: string): Promise<void>;
}

/**
 * Refreshes cached public pages (spec 05 §7). Expires at once; never throws, so a failed refresh doesn't
 * undo a saved change: the file is marked and the dashboard offers "Try again".
 */
export interface PublicRefresh {
  refresh(tags: readonly string[]): Promise<{ ok: boolean }>;
}

/** Tells search engines that URLs changed (IndexNow). Never throws. */
export interface SearchEngines {
  submit(urls: readonly string[]): Promise<void>;
}
