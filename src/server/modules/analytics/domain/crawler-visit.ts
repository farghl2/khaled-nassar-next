import { AI_CRAWLERS, type AiCrawlerName } from "@/shared/vocabulary/ai-crawlers";

/**
 * AI crawler visits (A-STATS-17, F-S08, spec 11 §2.4, §3.5): which catalog bot (or extra rule) a user agent
 * is, whether the policy refuses it, and whether its IP is one its company publishes.
 */

export type CrawlerBotGroup = "answer" | "training" | "other";
export type CrawlerMatch = { bot: string; group: CrawlerBotGroup };
export type CrawlerPolicyView = { bots: Partial<Record<AiCrawlerName, boolean>>; extraRules: readonly { userAgent: string; allow: boolean }[] };

/**
 * Where each company publishes its crawler addresses. Bots without a list (Anthropic, Meta, Common Crawl
 * and the robots-only tokens Google-Extended and Applebot-Extended) are always "unverified".
 */
export const CRAWLER_IP_SOURCES = ["openai-searchbot", "openai-chatgpt-user", "openai-gptbot", "perplexity-bot", "perplexity-user", "bingbot", "applebot"] as const;
export type CrawlerIpSource = (typeof CRAWLER_IP_SOURCES)[number];

const SOURCE_BY_BOT: Partial<Record<string, CrawlerIpSource>> = {
  "OAI-SearchBot": "openai-searchbot",
  "ChatGPT-User": "openai-chatgpt-user",
  GPTBot: "openai-gptbot",
  PerplexityBot: "perplexity-bot",
  "Perplexity-User": "perplexity-user",
  Bingbot: "bingbot",
  Applebot: "applebot",
};

export function ipSourceOf(bot: string): CrawlerIpSource | null {
  return SOURCE_BY_BOT[bot] ?? null;
}

const escape = (token: string) => token.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
/** The token as a whole word: "Applebot/0.1" is Applebot, "Applebot-Extended" is not. */
const tokenPattern = (token: string) => new RegExp(`(^|[^a-z0-9-])${escape(token)}($|[^a-z0-9-])`, "i");

/** Catalog bots, longest token first so a longer name wins over a shorter one it contains. */
const CATALOG = [...AI_CRAWLERS].sort((a, b) => b.userAgent.length - a.userAgent.length).map((crawler) => ({ crawler, pattern: tokenPattern(crawler.userAgent) }));

export function matchCrawler(userAgent: string | null | undefined, extraRules: CrawlerPolicyView["extraRules"] = []): CrawlerMatch | null {
  const agent = userAgent?.trim();
  if (!agent) return null;
  const known = CATALOG.find(({ pattern }) => pattern.test(agent));
  if (known) return { bot: known.crawler.userAgent, group: known.crawler.group };
  const extra = extraRules.find((rule) => tokenPattern(rule.userAgent).test(agent));
  return extra ? { bot: extra.userAgent, group: "other" } : null;
}

/** Refused: a catalog bot switched off, or an extra rule that disallows it. */
export function isRefused(match: CrawlerMatch, policy: CrawlerPolicyView): boolean {
  if (match.group !== "other") return policy.bots[match.bot as AiCrawlerName] === false;
  return policy.extraRules.some((rule) => rule.userAgent.toLowerCase() === match.bot.toLowerCase() && !rule.allow);
}

/** The path as counted: no query, at most 300 characters. */
export function countedPath(path: string): string {
  return (path.split("?")[0] ?? "/").slice(0, 300) || "/";
}
