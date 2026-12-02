import { revalidateTag } from "next/cache";
import type { PageRevalidator } from "./page-revalidator.port";

/** Next.js adapter: each tag once, with the "max" profile (stale-while-revalidate, Next.js 16). */
export class NextPageRevalidator implements PageRevalidator {
  async revalidate(tags: readonly string[]): Promise<void> {
    for (const tag of new Set(tags)) {
      try {
        revalidateTag(tag, "max");
      } catch (error: unknown) {
        console.warn("Failed to revalidate a cache tag", { tag, error });
      }
    }
  }
}
