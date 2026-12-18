/**
 * First path segments a page slug can't take (spec 08 §2.7): every route folder under
 * `app/(site)/[language]`, the pages other specs will add there, and the top-level areas. A test
 * checks that every route folder is listed.
 */
export const RESERVED_PAGE_SLUGS: readonly string[] = [
  "about",
  "api",
  "article-not-found",
  "articles",
  "brief",
  "corrections",
  "dashboard",
  "feed",
  "files",
  "live",
  "long-reads",
  "no-longer-available",
  "opinion",
  "preview",
  "search",
  "sections",
  "sitemap",
  "tags",
  "works",
];

export function isReservedPageSlug(slug: string): boolean {
  return RESERVED_PAGE_SLUGS.includes(slug);
}
