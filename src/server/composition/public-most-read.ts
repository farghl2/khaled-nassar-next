import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { CACHE_TAGS } from "@/server/platform/cache-revalidation/cache-tags";
import { useCases } from "./composition-root";

/**
 * "Most read" on the home page (T-DATA-01, spec 11 §2.3): the ids of the most-viewed articles in the last
 * 7 days by the platform counter, in one language. Kept for an hour; nothing refreshes it sooner.
 */
export async function loadMostReadIds(language: "ar" | "en"): Promise<string[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.mostRead(language));
  return useCases.listMostRead().execute({ language, limit: 5 });
}
