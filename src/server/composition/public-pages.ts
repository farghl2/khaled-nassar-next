import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { CACHE_TAGS } from "@/server/platform/cache-revalidation/cache-tags";
import { useCases } from "./composition-root";

/** "ar" | "en": server layers don't import shared/config (ADR 011). */
type Language = "ar" | "en";

/**
 * Cached reads for the static pages, the corrections log and the credits list (spec 08 §3.6, §8.3). A
 * publish, unpublish, delete or restore refreshes `pages` and the page's own tag at once.
 */

/** A published page by slug, or null. Tagged with `pages` so a missing slug starts working when one is published. */
export async function loadPublishedPage(language: Language, slug: string) {
  "use cache";
  cacheLife("max");
  const page = await useCases.getPublishedPage().execute({ language, slug });
  cacheTag(CACHE_TAGS.pages, ...(page ? [CACHE_TAGS.page(page.id)] : []));
  return page;
}

export async function loadPublishedPages() {
  "use cache";
  cacheLife("max");
  cacheTag(CACHE_TAGS.pages);
  return useCases.listPublishedPages().execute();
}

/** The corrections log: spec 03 refreshes the language's article lists on every correction and rewording. */
export async function loadCorrectionsLog(language: Language, page: number) {
  "use cache";
  cacheLife("hours");
  cacheTag(`articles:list:${language}`, CACHE_TAGS.corrections);
  return useCases.getCorrectionsLog().execute({ language, page });
}

/** Every public image in use with its credit; an hour is fresh enough for a credits list. */
export async function loadImageCredits(language: Language) {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.pages);
  return useCases.listImageCredits().execute({ language });
}
