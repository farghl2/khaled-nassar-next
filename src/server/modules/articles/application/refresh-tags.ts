import { CACHE_TAGS } from "@/server/platform/cache-revalidation/cache-tags";
import type { Article } from "../domain/article";
import type { Language } from "../domain/working-copy";

/**
 * The cache tags a public change to an article expires (spec 03 §7, spec 04 §2.12): the article itself,
 * every list that can show it (its section and tags, old and new), sitemaps, feeds and the home page.
 */
export function refreshTagsFor(article: Article, languages: readonly Language[], previous?: { sectionId: string | null; tagIds: readonly string[]; storyFileIds?: readonly string[] }): string[] {
  const sections = [article.props.sectionId, previous?.sectionId].filter((id): id is string => Boolean(id));
  const tags = [...article.props.tagIds, ...(previous?.tagIds ?? [])];
  const files = [...article.props.storyFileIds, ...(previous?.storyFileIds ?? [])];
  return [
    CACHE_TAGS.article(article.id),
    // The page is cached by slug before it knows the article id (a slug not yet published is cached as missing).
    ...(article.props.slug ? languages.map((language) => articleSlugTag(language, article.props.slug as string)) : []),
    ...sections.map(CACHE_TAGS.section),
    ...tags.map(CACHE_TAGS.tag),
    // A file's page lists its articles and timeline; the /files page counts its updates (spec 05 §7).
    ...files.map(CACHE_TAGS.storyFile),
    ...(files.length > 0 ? languages.map(CACHE_TAGS.storyFiles) : []),
    ...languages.flatMap((language) => [`articles:list:${language}`, `sitemap:${language}`, `feed:${language}`, `home:${language}`]),
  ].filter((tag, index, all) => all.indexOf(tag) === index);
}

/** Cache tag of an article page looked up by language and slug. */
export function articleSlugTag(language: Language, slug: string): string {
  return `article-slug:${language}:${slug}`;
}
