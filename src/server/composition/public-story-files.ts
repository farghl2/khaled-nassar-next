import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { CACHE_TAGS } from "@/server/platform/cache-revalidation/cache-tags";
import { useCases } from "./composition-root";

/**
 * Cached reads for the public story file pages (spec 05 §7, Rule 13). `story-files:{language}` covers
 * the /files page, `story-file-slug:{language}:{slug}` a file page looked up before its id is known,
 * `story-file:{id}` the file and every article page that shows it.
 */
export async function loadPublicStoryFiles(language: "ar" | "en", closedPage: number) {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.storyFiles(language));
  return useCases.listPublicStoryFiles().execute({ language, closedPage });
}

export async function loadPublicStoryFile(slug: string, language: "ar" | "en") {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.storyFileSlug(language, slug), CACHE_TAGS.storyFiles(language), CACHE_TAGS.redirects);
  const result = await useCases.getPublicStoryFile().execute({ slug, language });
  if (result.kind === "live") cacheTag(CACHE_TAGS.storyFile(result.file.id));
  return result;
}

/** Articles published in the file, newest first (spec 03's ListPublishedArticles with the file filter). */
export async function loadStoryFileArticles(language: "ar" | "en", storyFileId: string, pageSize: number) {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.storyFile(storyFileId), `articles:list:${language}`);
  return useCases.listPublishedArticles().execute({ language, storyFileId, page: 1, pageSize });
}

/** "Part of" and "Latest in this file" on an article page (R-ART-06). */
export async function loadArticleStoryFileContext(articleId: string, storyFileIds: readonly string[], language: "ar" | "en") {
  "use cache";
  cacheLife("hours");
  for (const id of storyFileIds) cacheTag(CACHE_TAGS.storyFile(id));
  return useCases.getArticleStoryFileContext().execute({ articleId, storyFileIds, language });
}

/** The /files page and each listed file, for the language's sitemap. */
export async function loadStoryFileSitemapEntries(language: "ar" | "en") {
  const entries = await useCases.listStoryFileSitemapEntries().execute({ language });
  if (entries.length === 0) return [];
  const newest = entries.reduce<Date | null>((latest, entry) => (entry.lastModified && (!latest || entry.lastModified > latest) ? entry.lastModified : latest), null);
  return [{ path: `/${language}/files`, lastModified: newest }, ...entries.map((entry) => ({ path: `/${language}/files/${entry.slug}`, lastModified: entry.lastModified }))];
}
