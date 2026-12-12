import { CACHE_TAGS } from "@/server/platform/cache-revalidation/cache-tags";
import { AI_CRAWLERS, defaultCrawlerAllowed, type AiCrawlerName } from "@/shared/vocabulary/ai-crawlers";
import type { CrawlerRule } from "@/shared/vocabulary/robots-txt";
import type { SettingsGroup } from "../settings-group";

export type ExtraCrawlerRule = { userAgent: string; allow: boolean };

/** The AI crawler policy (A-SET-03, spec 08 §3.1). The shape (tokens, domains, limits) is checked by the contract. */
export type AiCrawlersValue = {
  bots: Record<AiCrawlerName, boolean>;
  extraRules: ExtraCrawlerRule[];
  aiAssistantReferrers: string[];
};

const defaultBots = () => Object.fromEntries(AI_CRAWLERS.map((crawler) => [crawler.userAgent, defaultCrawlerAllowed(crawler)])) as Record<AiCrawlerName, boolean>;

export const AI_CRAWLERS_DEFAULTS: AiCrawlersValue = {
  bots: defaultBots(),
  extraRules: [],
  aiAssistantReferrers: ["chatgpt.com", "perplexity.ai", "claude.ai", "gemini.google.com", "copilot.microsoft.com"],
};

/** robots.txt groups in catalog order, then the extra rules (spec 08 §3.7). */
export function crawlerRules(value: AiCrawlersValue): CrawlerRule[] {
  return [...AI_CRAWLERS.map((crawler) => ({ userAgent: crawler.userAgent, allow: value.bots[crawler.userAgent] })), ...value.extraRules];
}

export const aiCrawlersGroup: SettingsGroup<AiCrawlersValue> = {
  key: "ai_crawlers",
  permission: "siteAi",
  tags: [CACHE_TAGS.settings("ai_crawlers")],
  defaults: AI_CRAWLERS_DEFAULTS,
  mediaOwnerId: "00000000-0000-4000-8000-5e7700000007",
  mediaFields: [],
  check() {
    // Every rule is in the shape: tokens, no catalog bot twice, limits (site-settings.contract.ts).
  },
  /** A bot added to the catalog since the save starts at its default; a bot removed from it is dropped. */
  normalise(value) {
    const stored = typeof value.bots === "object" && value.bots !== null ? (value.bots as Partial<Record<string, unknown>>) : {};
    const bots = Object.fromEntries(
      AI_CRAWLERS.map((crawler) => [crawler.userAgent, typeof stored[crawler.userAgent] === "boolean" ? stored[crawler.userAgent] : defaultCrawlerAllowed(crawler)]),
    ) as Record<AiCrawlerName, boolean>;
    return { ...value, bots };
  },
  summary: (value) => ({
    answerAllowed: AI_CRAWLERS.filter((crawler) => crawler.group === "answer" && value.bots[crawler.userAgent]).length,
    answerTotal: AI_CRAWLERS.filter((crawler) => crawler.group === "answer").length,
    trainingAllowed: AI_CRAWLERS.filter((crawler) => crawler.group === "training" && value.bots[crawler.userAgent]).length,
  }),
  fieldLabels: {
    bots: { ar: "زواحف الذكاء الاصطناعي", en: "AI crawlers" },
    extraRules: { ar: "قواعد إضافية", en: "Extra rules" },
    aiAssistantReferrers: { ar: "مواقع المساعدات الذكية", en: "AI assistant sites" },
  },
};
