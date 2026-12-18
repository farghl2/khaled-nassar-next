import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { CACHE_TAGS } from "@/server/platform/cache-revalidation/cache-tags";
import type { WorkKind } from "@/shared/vocabulary/works";
import { useCases } from "./composition-root";

/** "ar" | "en": server layers don't import shared/config (ADR 011). */
type Language = "ar" | "en";
type WorksFilter = { kind?: WorkKind; bookLanguage?: Language };

/**
 * Cached reads for the works page and About's works and reviews (spec 10 §7). Every change to a work or a
 * visible review refreshes the `works` tag at once.
 */

export async function loadPublicWorks(language: Language, filter: WorksFilter = {}) {
  "use cache";
  cacheLife("max");
  cacheTag(CACHE_TAGS.works);
  return useCases.listPublicWorks().execute({ language, ...filter });
}

export async function loadAboutWorks(language: Language) {
  "use cache";
  cacheLife("max");
  cacheTag(CACHE_TAGS.works);
  return useCases.listAboutWorks().execute({ language });
}

export async function loadPublicReviews(language: Language, limit?: number) {
  "use cache";
  cacheLife("max");
  cacheTag(CACHE_TAGS.works);
  return useCases.listPublicReviews().execute({ language, ...(limit !== undefined ? { limit } : {}) });
}

/** `/works` and `/works/request` in a language's sitemap, only while at least one work is shown. */
export async function loadWorksSitemapEntries(language: Language) {
  const { total } = await loadAboutWorks(language);
  if (total === 0) return [];
  return [
    { path: `/${language}/works`, lastModified: null },
    { path: `/${language}/works/request`, lastModified: null },
  ];
}
