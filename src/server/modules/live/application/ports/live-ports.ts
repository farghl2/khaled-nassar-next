import type { Language } from "../../domain/home-pin";

/**
 * What the live module needs from other modules (spec 06 §4.3). Modules never import each other's layers:
 * the composition root builds these from their index.ts.
 */

/** A published article in one language, as the lead story and the breaking banner show it. */
export type LeadStoryArticleCard = {
  articleId: string;
  slug: string;
  title: string;
  publishedAt: Date;
  /** The article type (`breaking`, `news`…); only the breaking banner reads it. */
  type?: string | null;
};

/** The articles module's `ArticlesForBrief` (spec 06 §2 "Changes in built modules", articles item 3). */
export interface PublishedArticles {
  /** Cards of the ids published in the language, in the order given; the rest are left out. */
  cardsByIds(input: { ids: readonly string[]; language: Language }): Promise<LeadStoryArticleCard[]>;
  /** Published articles in the language whose headline contains `q` (all when empty), newest first; only these types when given. */
  search(input: { language: Language; q: string; limit: number; types?: readonly string[] }): Promise<LeadStoryArticleCard[]>;
}

/** A live coverage as the banner points to it (spec 06 §2.6). Coverage pages are built in phase 2. */
export type LiveCoverageSummary = { id: string; slug: string; title: string; language: Language; status: "live" | "ended" };

export interface LiveCoverageLookup {
  /** The coverages with these ids; unknown ids are left out. */
  byIds(ids: readonly string[]): Promise<LiveCoverageSummary[]>;
}

/** Names of staff members, for "started by" on the banner screen. Removed people are left out. */
export interface StaffNames {
  names(userIds: readonly string[]): Promise<Map<string, string>>;
}

/** Push and email for readers: spec 09 decides who is told. Does nothing until then (spec 06 §1). */
export interface BreakingNotifications {
  breakingStarted(alert: { id: string; language: Language; articleId: string | null }): Promise<void>;
}

export class NoBreakingNotifications implements BreakingNotifications {
  async breakingStarted(): Promise<void> {}
}

/**
 * Where a failure that must not reach the caller is reported (spec 06 §2.0): the banner after a publish
 * can fail, the article stays published, and someone must still hear about it.
 */
export interface FailureReporter {
  report(error: unknown, context: Record<string, unknown>): void;
}

/** Is this image ready to use? Same answer shape as the other modules' media gateways. */
export type LiveMediaCheck = { ok: true } | { ok: false; reason: "not_found" | "not_ready" | "wrong_kind" };

/** A ready public image as the live page shows it (media's GetMediaSummaries). */
export type LiveImageSummary = { id: string; url: string; width: number; height: number; altAr: string | null; altEn: string | null; credit: string | null; dominantColor: string | null };

/** The media module, as live updates use it (spec 06 §4.3 MediaGateway). */
export interface LiveMedia {
  checkImage(mediaId: string): Promise<LiveMediaCheck>;
  /** Replaces the update's `image` usage rows (empty list removes them), so the library refuses the delete. */
  recordImage(updateId: string, mediaIds: readonly string[]): Promise<void>;
  summaries(mediaIds: readonly string[]): Promise<Map<string, LiveImageSummary>>;
}

/** Push and email for readers when a key update is posted: spec 09. Does nothing until then. */
export interface LiveNotifications {
  keyLiveUpdatePosted(update: { id: string; coverageId: string; language: Language }): Promise<void>;
}

export class NoLiveNotifications implements LiveNotifications {
  async keyLiveUpdatePosted(): Promise<void> {}
}

/** IndexNow, through spec 03's job: a new live page is submitted when coverage starts. */
export interface LiveIndexNow {
  submit(urls: readonly string[]): Promise<void>;
}
