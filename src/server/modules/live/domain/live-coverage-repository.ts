import type { Language } from "./home-pin";
import type { LiveCoverage, LiveStatus, LiveUpdate } from "./live-coverage";

export type LiveListFilter = { status?: LiveStatus; language?: Language; page: number; pageSize: number };

/** Updates older than this one, for "See more": `postedAt` then id, both descending. */
export type LiveUpdateCursor = { postedAt: Date; id: string };

/** `live_coverage` and `live_update` (spec 06 §4.3). A coverage is never deleted. */
export interface LiveCoverageRepository {
  save(coverage: LiveCoverage): Promise<void>;
  findById(id: string): Promise<LiveCoverage | null>;
  findBySlug(slug: string): Promise<LiveCoverage | null>;
  slugExists(slug: string): Promise<boolean>;
  /** Newest start first, with each coverage's update count. */
  list(filter: LiveListFilter): Promise<{ items: { coverage: LiveCoverage; updates: number }[]; total: number }>;
  /** All coverages in a language, for the sitemap. */
  listForSitemap(language: Language): Promise<LiveCoverage[]>;
  saveUpdate(update: LiveUpdate): Promise<void>;
  findUpdate(coverageId: string, updateId: string): Promise<LiveUpdate | null>;
  findUpdateByClientId(clientId: string): Promise<LiveUpdate | null>;
  deleteUpdate(updateId: string): Promise<void>;
  /** Newest first; `before` gives the next older page. `hasOlder` says whether more remain. */
  listUpdates(coverageId: string, input: { before?: LiveUpdateCursor; limit: number; keyOnly?: boolean }): Promise<{ items: LiveUpdate[]; hasOlder: boolean }>;
}
