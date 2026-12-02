/**
 * ISR cache tags (engineering instructions, Rule 13; spec 04 §2.12). Public pages tag what they read;
 * writes revalidate the same tags through the PageRevalidator port.
 */
export const CACHE_TAGS = {
  article: (id: string) => `article:${id}`,
  section: (id: string) => `section:${id}`,
  tag: (id: string) => `tag:${id}`,
  /** The ordered section list: menu, home block, pickers. */
  sections: "sections",
  /** Tag lookups by slug, including "no such tag" answers. */
  tags: "tags",
  redirects: "redirects",
} as const;
