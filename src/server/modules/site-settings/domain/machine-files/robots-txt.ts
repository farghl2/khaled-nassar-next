/** One crawler group in robots.txt: its user agent token and whether it may read the site. */
export type CrawlerRule = { userAgent: string; allow: boolean };

export type RobotsInput = {
  /** False on previews and staging (`VERCEL_ENV`, `SITE_INDEXING`), or when the site is hidden in SEO settings. */
  indexable: boolean;
  /** One group per crawler from the AI crawler policy (spec 08 slice 8), then the extra rules. */
  crawlers: readonly CrawlerRule[];
  sitemapUrl: string;
};

/** Paths no crawler may read, in every group (A-SET-03: the dashboard is always blocked). */
const ALWAYS_BLOCKED = ["/dashboard", "/api"];

/**
 * robots.txt (spec 08 §3.7): a group per crawler, then `User-agent: *` allowed, each with the dashboard
 * and API blocked, then the sitemap. A site that mustn't be indexed answers `Disallow: /` for everyone.
 */
export function buildRobotsTxt(input: RobotsInput): string {
  if (!input.indexable) return "User-agent: *\nDisallow: /\n";
  const groups = [...input.crawlers, { userAgent: "*", allow: true }].map((rule) =>
    [`User-agent: ${rule.userAgent}`, rule.allow ? "Allow: /" : "Disallow: /", ...ALWAYS_BLOCKED.map((path) => `Disallow: ${path}`)].join("\n"),
  );
  return `${groups.join("\n\n")}\n\nSitemap: ${input.sitemapUrl}\n`;
}
