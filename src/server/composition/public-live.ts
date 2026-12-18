import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { CACHE_TAGS } from "@/server/platform/cache-revalidation/cache-tags";
import { useCases } from "./composition-root";

/** "ar" | "en": server layers don't import shared/config (ADR 011). */
type Language = "ar" | "en";

/**
 * `/{lang}/live/{slug}` (spec 06 §2.8, §8.3): the coverage with its latest 50 updates. Tagged by slug (so a
 * coverage started on a slug that 404'd before shows at once) and by id; every change expires both at once.
 */
export async function loadPublicLive(slug: string, language: Language) {
  "use cache";
  cacheTag(CACHE_TAGS.liveSlug(slug));
  const result = await useCases.getPublicLiveCoverage().execute({ slug, language });
  if (result && "live" in result) cacheTag(CACHE_TAGS.live(result.live.id));
  cacheLife("hours");
  return result;
}

/** Every live page of the language, for its sitemap (T-SEO-01); read by a sitemap request, never a page view. */
export async function loadLiveSitemapEntries(language: Language) {
  const entries = await useCases.listLiveSitemapEntries().execute({ language });
  return entries.map((entry) => ({ path: entry.path, lastModified: new Date(entry.lastModified) }));
}
