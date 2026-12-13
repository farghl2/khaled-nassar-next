import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { CACHE_TAGS } from "@/server/platform/cache-revalidation/cache-tags";
import { briefCacheProfile, briefCacheSeconds } from "./brief-cache-lifetime";
import { useCases } from "./composition-root";

/** "ar" | "en": server layers don't import shared/config (ADR 011). */
type Language = "ar" | "en";

/**
 * `/{lang}/brief` (no day) and `/{lang}/brief/{day}` (spec 06 §8.3). Tagged `briefs:{lang}` (scheduling
 * changes the next time), the day's `brief:{lang}:{day}`, and `settings:brief` for the usual time.
 */
export async function loadPublicBrief(language: Language, day: string | null) {
  "use cache";
  cacheTag(CACHE_TAGS.briefs(language), CACHE_TAGS.settings("brief"));
  const result = await useCases.getPublicBrief().execute({ language, ...(day ? { date: day } : {}) });
  if (day) cacheTag(CACHE_TAGS.brief(language, day));
  if (result.brief) cacheTag(CACHE_TAGS.brief(language, result.brief.briefDate));
  cacheLife(briefCacheProfile(briefCacheSeconds(result.nextChangeAt, new Date())));
  return result;
}

/** The home page's brief block: today's brief, else the latest with its date (F-R04). */
export async function loadHomeBrief(language: Language) {
  "use cache";
  cacheTag(CACHE_TAGS.briefs(language));
  const result = await useCases.getHomeBrief().execute({ language });
  cacheLife(briefCacheProfile(briefCacheSeconds(result.nextChangeAt, new Date())));
  return result;
}

/** `/{lang}/brief/archive?page=n`, and "Previous briefs" under a brief (R-BRIEF-02). */
export async function loadBriefArchive(language: Language, page: number) {
  "use cache";
  cacheTag(CACHE_TAGS.briefs(language));
  const result = await useCases.listPublicBriefs().execute({ language, page });
  cacheLife(briefCacheProfile(briefCacheSeconds(result.nextChangeAt, new Date())));
  return result;
}

/** The archive and every public brief, for the language's sitemap (T-SEO-01). `/brief` itself points to the dated page. */
export async function loadBriefSitemapEntries(language: Language) {
  const entries = await useCases.listBriefSitemapEntries().execute({ language });
  if (entries.length === 0) return [];
  const newest = entries.reduce((latest, entry) => (entry.lastModified > latest ? entry.lastModified : latest), entries[0]!.lastModified);
  return [{ path: `/${language}/brief/archive`, lastModified: newest }, ...entries.map((entry) => ({ path: `/${language}/brief/${entry.briefDate}`, lastModified: entry.lastModified }))];
}
