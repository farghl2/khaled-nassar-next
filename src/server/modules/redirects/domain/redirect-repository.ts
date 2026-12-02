import type { Redirect } from "./redirect";

/** Where redirects are stored. Joins the caller's transaction (a slug change and its redirect are one write). */
export interface RedirectRepository {
  findByFromPath(fromPath: string): Promise<Redirect | null>;
  /** Points every redirect that ends at `oldToPath` to `newToPath` (no chains). */
  repointTo(oldToPath: string, newToPath: string): Promise<void>;
  deleteFrom(fromPath: string): Promise<void>;
  /** Inserts, or updates the row that already has this `fromPath`. */
  upsert(redirect: Redirect): Promise<void>;
}
