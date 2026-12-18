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
  /** A story file page and every article page that shows the file (spec 05 §7). */
  storyFile: (id: string) => `story-file:${id}`,
  /** A story file page looked up by slug, including "no such file" answers. */
  storyFileSlug: (language: string, slug: string) => `story-file-slug:${language}:${slug}`,
  /** The /files page of a language. */
  storyFiles: (language: string) => `story-files:${language}`,
  storyFileFeed: (id: string) => `feed:story-file:${id}`,
  /** One settings group (spec 08 §3.6): `settings:identity`, `settings:menu`… */
  settings: (key: string) => `settings:${key}`,
  /** The list of published static pages: footer, menu, sitemaps (spec 08 §3.6). */
  pages: "pages",
  page: (id: string) => `page:${id}`,
  /** The corrections log (spec 08 §3.6); spec 03 also refreshes the language's article lists. */
  corrections: "corrections",
  /** One day's brief page in a language (spec 06 §7). */
  brief: (language: string, date: string) => `brief:${language}:${date}`,
  /** Every brief list of a language: today's brief, the archive and the home block (spec 06 §7). */
  briefs: (language: string) => `briefs:${language}`,
  /** The home page's lead story in a language: pinning and removing refresh it (spec 06 §2.12). */
  homePin: (language: string) => `home-pin:${language}`,
  /** One live coverage page: its summary and updates (spec 06 §7). */
  live: (id: string) => `live:${id}`,
  /** A live page looked up by slug, including "no such coverage" answers. */
  liveSlug: (slug: string) => `live-slug:${slug}`,
  /** The live coverages of a language, for the sitemap. */
  lives: (language: string) => `lives:${language}`,
  /** The home page's "Most read" of a language (T-DATA-01, spec 11): it simply expires every hour. */
  mostRead: (language: string) => `most-read:${language}`,
  /** Works and reviews: the works page, About's works and reviews, and the sitemap (spec 10 §7). */
  works: "works",
} as const;
