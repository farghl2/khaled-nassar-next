/**
 * robots.txt as text (spec 08 §3.7). Shared so the AI crawlers screen previews the same file the site
 * serves, and the crawler check can read it back.
 */

/** One crawler group in robots.txt: its user agent token and whether it may read the site. */
export type CrawlerRule = { userAgent: string; allow: boolean };

export type RobotsInput = {
  /** False on previews and staging (`VERCEL_ENV`, `SITE_INDEXING`), or when the site is hidden in SEO settings. */
  indexable: boolean;
  /** One group per crawler from the AI crawler policy, then the extra rules. */
  crawlers: readonly CrawlerRule[];
  sitemapUrl: string;
};

/** Paths no crawler may read, in every group (A-SET-03: the dashboard is always blocked). */
export const ALWAYS_BLOCKED_PATHS = ["/dashboard", "/api"] as const;

/**
 * A group per crawler, then `User-agent: *` allowed, each with the dashboard and API blocked, then the
 * sitemap. A site that mustn't be indexed answers `Disallow: /` for everyone.
 */
export function buildRobotsTxt(input: RobotsInput): string {
  if (!input.indexable) return "User-agent: *\nDisallow: /\n";
  const groups = [...input.crawlers, { userAgent: "*", allow: true }].map((rule) =>
    [`User-agent: ${rule.userAgent}`, rule.allow ? "Allow: /" : "Disallow: /", ...ALWAYS_BLOCKED_PATHS.map((path) => `Disallow: ${path}`)].join("\n"),
  );
  return `${groups.join("\n\n")}\n\nSitemap: ${input.sitemapUrl}\n`;
}

type RobotsGroup = { agents: string[]; rules: { allow: boolean; path: string }[] };

function parseGroups(text: string): RobotsGroup[] {
  const groups: RobotsGroup[] = [];
  let current: RobotsGroup | null = null;
  let readingAgents = false;
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, "").trim();
    const colon = line.indexOf(":");
    if (colon < 0) continue;
    const field = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();
    if (field === "user-agent") {
      if (!current || !readingAgents) {
        current = { agents: [], rules: [] };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      readingAgents = true;
    } else if ((field === "allow" || field === "disallow") && current) {
      readingAgents = false;
      // An empty Disallow allows everything: no rule.
      if (value !== "") current.rules.push({ allow: field === "allow", path: value });
    } else {
      readingAgents = false;
    }
  }
  return groups;
}

/**
 * May this user agent read `path` (RFC 9309): its own group, else `*`; the longest matching rule wins,
 * Allow wins a tie. Wildcards in paths aren't used by our file and are read literally.
 */
export function robotsAllows(text: string, userAgent: string, path: string): boolean {
  const groups = parseGroups(text);
  const agent = userAgent.toLowerCase();
  const own = groups.filter((group) => group.agents.includes(agent));
  const chosen = own.length > 0 ? own : groups.filter((group) => group.agents.includes("*"));
  const matches = chosen.flatMap((group) => group.rules).filter((rule) => path.startsWith(rule.path));
  if (matches.length === 0) return true;
  const best = matches.reduce((winner, rule) =>
    rule.path.length > winner.path.length || (rule.path.length === winner.path.length && rule.allow) ? rule : winner,
  );
  return best.allow;
}
