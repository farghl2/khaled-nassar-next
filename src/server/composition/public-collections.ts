import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { CACHE_TAGS } from "@/server/platform/cache-revalidation/cache-tags";
import { useCases } from "./composition-root";
import { isArticleType } from "@/shared/vocabulary/article-types";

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

export type ListPublishedArticlesInput = {
  sectionId?: string;
  tagId?: string;
  types?: readonly string[];
  /** Only these articles, e.g. the home page's lead story. */
  ids?: readonly string[];
  language: "ar" | "en";
  page: number;
  pageSize: number;
};

/** A list card's image: the CDN url, its size (to reserve space) and its alt text in the card's language. */
export type ListedArticleImage = { url: string; width: number; height: number; alt: string | null; dominantColor: string | null };

export type ListedArticle = {
  id: string;
  slug: string;
  title: string;
  type: string;
  publishedAt: Date;
  subheadline: string | null;
  readingMinutes: number;
  image: ListedArticleImage | null;
};

export type PublishedArticlesPage = {
  items: ListedArticle[];
  meta: { page: number; pageSize: number; total: number };
};

/**
 * One page of published articles from spec 03's ListPublishedArticles (spec 04 §2.12); tagged by the
 * section or tag it lists and by the language's article lists, which spec 03 expires on every public change.
 */
export async function loadArticles(input: ListPublishedArticlesInput): Promise<PublishedArticlesPage> {
  "use cache";
  cacheLife("hours");
  if (input.sectionId) cacheTag(CACHE_TAGS.section(input.sectionId));
  if (input.tagId) cacheTag(CACHE_TAGS.tag(input.tagId));
  cacheTag(`articles:list:${input.language}`);
  const { items, meta } = await useCases.listPublishedArticles().execute({ ...input, types: input.types?.filter(isArticleType) });
  return {
    items: items.map((item) => ({
      id: item.articleId,
      slug: item.slug,
      title: item.title,
      type: item.type,
      publishedAt: new Date(item.publishedAt),
      subheadline: item.subheadline,
      readingMinutes: item.readingMinutes,
      image: item.featuredImage ? { url: item.featuredImage.url, width: item.featuredImage.width, height: item.featuredImage.height, alt: item.featuredImage.alt, dominantColor: item.featuredImage.dominantColor } : null,
    })),
    meta,
  };
}
