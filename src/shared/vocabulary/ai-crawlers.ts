/**
 * The AI crawlers the journalist decides about (A-SET-03, spec 08 §3.7), in two groups. Googlebot is
 * never listed: blocking it would take the site out of Google. `Google-Extended` only controls training.
 */
export type CrawlerGroup = "answer" | "training";

export type AiCrawler = {
  /** The robots.txt user agent token; also the key in the saved policy. */
  userAgent: string;
  group: CrawlerGroup;
  /** Who runs it, shown under the switch. */
  operator: string;
};

export const AI_CRAWLERS = [
  { userAgent: "OAI-SearchBot", group: "answer", operator: "OpenAI" },
  { userAgent: "ChatGPT-User", group: "answer", operator: "OpenAI" },
  { userAgent: "PerplexityBot", group: "answer", operator: "Perplexity" },
  { userAgent: "Perplexity-User", group: "answer", operator: "Perplexity" },
  { userAgent: "Claude-SearchBot", group: "answer", operator: "Anthropic" },
  { userAgent: "Claude-User", group: "answer", operator: "Anthropic" },
  { userAgent: "Bingbot", group: "answer", operator: "Microsoft" },
  { userAgent: "Applebot", group: "answer", operator: "Apple" },
  { userAgent: "GPTBot", group: "training", operator: "OpenAI" },
  { userAgent: "ClaudeBot", group: "training", operator: "Anthropic" },
  { userAgent: "Google-Extended", group: "training", operator: "Google" },
  { userAgent: "Applebot-Extended", group: "training", operator: "Apple" },
  { userAgent: "CCBot", group: "training", operator: "Common Crawl" },
  { userAgent: "Meta-ExternalAgent", group: "training", operator: "Meta" },
] as const satisfies readonly AiCrawler[];

export type AiCrawlerName = (typeof AI_CRAWLERS)[number]["userAgent"];

export const AI_CRAWLER_NAMES = AI_CRAWLERS.map((crawler) => crawler.userAgent) as AiCrawlerName[];

/**
 * Answer and search bots are allowed so the site appears in AI answers; training bots are blocked until
 * the journalist turns them on (owner decision 2026-12-12, spec 08 §2.12): training can't be taken back.
 */
export function defaultCrawlerAllowed(crawler: Pick<AiCrawler, "group">): boolean {
  return crawler.group === "answer";
}

export const AI_CRAWLER_LIMITS = { extraRules: 20, referrers: 30 } as const;

/** A robots.txt user agent token: letters, digits, `-`, `_`, `.`, `/` (no spaces, no `*`). */
export const USER_AGENT_TOKEN = /^[A-Za-z0-9][A-Za-z0-9._\/-]{0,59}$/;

/** A bare domain such as `chatgpt.com` (AI assistant sites, read by spec 11). */
export const REFERRER_DOMAIN = /^(?=.{3,100}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/;

/** What the server-side check found for one answer bot (spec 08 §2.13). */
export const CRAWLER_CHECK_RESULTS = ["allowed", "blocked_by_cdn", "blocked_by_robots", "error"] as const;
export type CrawlerCheckResult = (typeof CRAWLER_CHECK_RESULTS)[number];
