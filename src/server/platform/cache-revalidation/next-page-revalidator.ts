import { revalidateTag } from "next/cache";
import type { PageRevalidator } from "./page-revalidator.port";

/**
 * Next.js adapter: each tag once.
 * - "max" (stale-while-revalidate): the next visitor still gets the old page while it rebuilds (spec 04).
 * - "immediate" (`{ expire: 0 }`): the next visitor gets the new page; for settings, which must show
 *   "as soon as they are saved" (spec 08 §2.4).
 */
export class NextPageRevalidator implements PageRevalidator {
  constructor(private readonly mode: "max" | "immediate" = "max") {}

  async revalidate(tags: readonly string[]): Promise<void> {
    for (const tag of new Set(tags)) {
      try {
        revalidateTag(tag, this.mode === "immediate" ? { expire: 0 } : "max");
      } catch (error: unknown) {
        console.warn("Failed to revalidate a cache tag", { tag, error });
      }
    }
  }
}
