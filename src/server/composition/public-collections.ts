import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { CACHE_TAGS } from "@/server/platform/cache-revalidation/cache-tags";
import { useCases } from "./composition-root";
import { NoPublishedArticles } from "./published-articles-instance";
import type { ListPublishedArticlesInput, PublishedArticlesPage } from "./published-articles";

/**
 * Cached reads for the public section, tag and opinion pages (spec 04 §8, Rule 13). Each one is tagged
 * so a write revalidates exactly what it changed: `sections` for the list and slugs, `tags` for tag
 * lookups, `section:{id}` and `tag:{id}` for one page and its articles, `redirects` for old URLs.
 */
export async function loadSectionBySlug(slug: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.sections);
  const section = await useCases.getSectionBySlug().execute({ slug });
  if (section) cacheTag(CACHE_TAGS.section(section.id));
  return section;
}

export async function loadTagBySlug(slug: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.tags);
  const tag = await useCases.getTagBySlug().execute({ slug });
  if (tag) cacheTag(CACHE_TAGS.tag(tag.id));
  return tag;
}

export async function loadPublicSections(language: "ar" | "en") {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.sections);
  return useCases.listPublicSections().execute({ language });
}

export async function loadRedirect(path: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.redirects);
  return useCases.findRedirect().execute({ path });
}

/** One page of published articles; tagged by the section or tag it lists (spec 03 revalidates those). */
export async function loadArticles(input: ListPublishedArticlesInput): Promise<PublishedArticlesPage> {
  "use cache";
  cacheLife("hours");
  if (input.sectionId) cacheTag(CACHE_TAGS.section(input.sectionId));
  if (input.tagId) cacheTag(CACHE_TAGS.tag(input.tagId));
  cacheTag("articles:lists");
  return NoPublishedArticles.execute(input);
}
