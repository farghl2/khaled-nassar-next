import type { ClockPort } from "@/server/platform/clock/clock.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import { AI_CRAWLERS, type CrawlerCheckResult } from "@/shared/vocabulary/ai-crawlers";
import { robotsAllows, type CrawlerRule } from "@/shared/vocabulary/robots-txt";
import { aiCrawlersGroup, crawlerRules, type AiCrawlersValue } from "../domain/groups/ai-crawlers";
import type { SettingsRepository, SiteStatusStore } from "../domain/repositories";
import { normaliseValue } from "../domain/settings-value";
import type { CrawlerPolicy, CrawlerProbe, CrawlerProbeAnswer } from "./ports/site-settings-ports";

/** site_status key of the last check (spec 08 §6). */
export const AI_CRAWLER_CHECK = "ai_crawler_check";

/** The test page every answer bot is sent to: the Arabic home. */
const TEST_PATH = "/ar";

export type CrawlerCheckRow = { userAgent: string; result: CrawlerCheckResult; status: number | null };
export type AiCrawlerCheck = { checkedAt: string | null; results: CrawlerCheckRow[] };

/** The robots.txt groups for the saved policy, read by GetRobotsTxt (spec 08 §3.7). */
export class AiCrawlerPolicy implements CrawlerPolicy {
  constructor(private readonly settings: SettingsRepository) {}

  async rules(): Promise<CrawlerRule[]> {
    return crawlerRules(normaliseValue(aiCrawlersGroup, (await this.settings.find(aiCrawlersGroup.key))?.value));
  }
}

/**
 * The saved policy as analytics needs it (spec 11 §2.4, §2.5): which bots are refused in proxy.ts, the
 * extra rules, and the AI assistant sites for grouping traffic sources. Defaults when never saved.
 */
export class GetAiCrawlerPolicy {
  constructor(private readonly settings: SettingsRepository) {}

  async execute(): Promise<AiCrawlersValue> {
    return normaliseValue(aiCrawlersGroup, (await this.settings.find(aiCrawlersGroup.key))?.value);
  }
}

/**
 * What a crawler's request tells us. Cloudflare marks its own blocks with `cf-mitigated`; a 403 or 429
 * without it is still a block somewhere in front of the site. Anything else that isn't 2xx is an error.
 */
export function readProbeAnswer(answer: CrawlerProbeAnswer): CrawlerCheckResult {
  if (answer.status === null) return "error";
  if (answer.cloudflareMitigated || answer.status === 403 || answer.status === 429) return "blocked_by_cdn";
  return answer.status >= 200 && answer.status < 400 ? "allowed" : "error";
}

/**
 * "Check" (A-SET-03, spec 08 §2.13): every answer bot the policy allows asks for the Arabic home with
 * its user agent, all at once. Our own robots.txt is read first: a bot it refuses isn't fetched. The
 * result is approximate (Cloudflare may treat the real bot, known by its IP, differently); the screen says so.
 */
export class CheckAiCrawlerAccess {
  constructor(
    private readonly settings: SettingsRepository,
    private readonly robots: { execute(): Promise<string> },
    private readonly probe: CrawlerProbe,
    private readonly status: SiteStatusStore,
    private readonly clock: ClockPort,
    private readonly siteUrl: string,
  ) {}

  async execute(actor: Actor): Promise<AiCrawlerCheck> {
    requirePermission(actor, "siteAi");
    const policy = normaliseValue(aiCrawlersGroup, (await this.settings.find(aiCrawlersGroup.key))?.value);
    const robotsTxt = await this.robots.execute();
    const url = new URL(TEST_PATH, this.siteUrl).toString();
    const allowed = AI_CRAWLERS.filter((crawler) => crawler.group === "answer" && policy.bots[crawler.userAgent]);
    const results = await Promise.all(
      allowed.map(async ({ userAgent }): Promise<CrawlerCheckRow> => {
        if (!robotsAllows(robotsTxt, userAgent, TEST_PATH)) return { userAgent, result: "blocked_by_robots", status: null };
        const answer = await this.probe.fetchAs(userAgent, url);
        return { userAgent, result: readProbeAnswer(answer), status: answer.status };
      }),
    );
    const check: AiCrawlerCheck = { checkedAt: this.clock.now().toISOString(), results };
    await this.status.put(AI_CRAWLER_CHECK, check);
    return check;
  }
}

/** The last check, shown when the screen opens. */
export class GetAiCrawlerCheck {
  constructor(private readonly status: SiteStatusStore) {}

  async execute(actor: Actor): Promise<AiCrawlerCheck> {
    requirePermission(actor, "siteAi");
    return ((await this.status.get(AI_CRAWLER_CHECK)) as AiCrawlerCheck | null) ?? { checkedAt: null, results: [] };
  }
}
