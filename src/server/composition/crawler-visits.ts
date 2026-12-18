import "server-only";
import type { CrawlerDecision } from "@/server/modules/analytics";
import { clientIpFromHeaders } from "@/server/platform/http/public-request";
import { useCases } from "./composition-root";

/**
 * AI crawlers in proxy.ts (F-S08, spec 11 §2.4): is the request a catalog bot, and does the policy refuse
 * it? The policy is remembered for 5 minutes, so most requests cost no database query. A failure lets the
 * request through: a database blip must never block readers or answer bots.
 */
export async function decideCrawler(userAgent: string | null): Promise<CrawlerDecision | null> {
  try {
    return await useCases.decideCrawlerAccess().execute(userAgent);
  } catch (error) {
    console.error("Crawler decision failed", error);
    return null;
  }
}

/** Counts the visit after the response (A-STATS-17); the IP is only compared with the published lists, never stored. */
export async function countCrawlerVisit(decision: CrawlerDecision, headers: Pick<Headers, "get">, path: string): Promise<void> {
  try {
    await useCases.recordCrawlerVisit().execute({ decision, ip: clientIpFromHeaders(headers), path });
  } catch (error) {
    console.error("Counting a crawler visit failed", error);
  }
}
