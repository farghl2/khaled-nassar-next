import { revalidateTag } from "next/cache";
import type { PublicRefresh } from "../application/ports/article-ports";

/**
 * Expires article cache tags at once (spec 03 §2.5, §7): `{ expire: 0 }`, so the next reader gets the
 * new version, not a stale page while it rebuilds (a correction or an unpublish must show right away).
 * Retries 3 times (1 s, 2 s, 4 s); reports failure instead of throwing, so the saved change stands.
 */
export class NextArticleRefresh implements PublicRefresh {
  constructor(private readonly sleep: (ms: number) => Promise<void> = (ms) => new Promise((resolve) => setTimeout(resolve, ms))) {}

  async refresh(tags: readonly string[]): Promise<{ ok: boolean }> {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      try {
        for (const tag of new Set(tags)) revalidateTag(tag, { expire: 0 });
        return { ok: true };
      } catch (error: unknown) {
        console.warn("Failed to refresh article pages", { attempt, error });
        if (attempt < 3) await this.sleep(1000 * 2 ** attempt);
      }
    }
    return { ok: false };
  }
}
