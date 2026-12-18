import type { CrawlerIpSource } from "../domain/crawler-visit";
import type { CrawlerIpRangeSource } from "../application/ports/analytics-ports";

/** The official lists, in Google's `{ prefixes: [{ ipv4Prefix | ipv6Prefix }] }` format (spec 11 §2.4). */
export const CRAWLER_IP_URLS: Record<CrawlerIpSource, string> = {
  "openai-searchbot": "https://openai.com/searchbot.json",
  "openai-chatgpt-user": "https://openai.com/chatgpt-user.json",
  "openai-gptbot": "https://openai.com/gptbot.json",
  "perplexity-bot": "https://www.perplexity.com/perplexitybot.json",
  "perplexity-user": "https://www.perplexity.com/perplexity-user.json",
  bingbot: "https://www.bing.com/toolbox/bingbot.json",
  applebot: "https://search.developer.apple.com/applebot.json",
};

const TIMEOUT_MS = 5_000;

/** The CIDR ranges in one published list; anything else in it is ignored. */
export function parsePrefixList(json: unknown): string[] {
  const prefixes = typeof json === "object" && json !== null ? (json as { prefixes?: unknown }).prefixes : undefined;
  if (!Array.isArray(prefixes)) return [];
  return prefixes.flatMap((entry: unknown) => {
    if (typeof entry !== "object" || entry === null) return [];
    const { ipv4Prefix, ipv6Prefix } = entry as { ipv4Prefix?: unknown; ipv6Prefix?: unknown };
    return [ipv4Prefix, ipv6Prefix].filter((value): value is string => typeof value === "string" && value.includes("/"));
  });
}

export class FetchCrawlerIpRanges implements CrawlerIpRangeSource {
  constructor(private readonly fetchImpl: typeof fetch = fetch) {}

  async fetch(source: CrawlerIpSource): Promise<string[]> {
    const response = await this.fetchImpl(CRAWLER_IP_URLS[source], { signal: AbortSignal.timeout(TIMEOUT_MS), headers: { accept: "application/json" } });
    if (!response.ok) throw new Error(`${source} answered ${response.status}`);
    return parsePrefixList(await response.json());
  }
}
