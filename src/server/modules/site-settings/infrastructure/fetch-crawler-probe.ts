import type { CrawlerProbe, CrawlerProbeAnswer } from "../application/ports/site-settings-ports";

/** The test page is fetched as each crawler, with only its user agent token in the header (spec 08 §2.13). */
const TIMEOUT_MS = 5_000;

export class FetchCrawlerProbe implements CrawlerProbe {
  constructor(private readonly get: typeof fetch = fetch) {}

  async fetchAs(userAgent: string, url: string): Promise<CrawlerProbeAnswer> {
    try {
      const response = await this.get(url, {
        headers: { "user-agent": `Mozilla/5.0 (compatible; ${userAgent})`, accept: "text/html" },
        redirect: "follow",
        cache: "no-store",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      await response.body?.cancel();
      return { status: response.status, cloudflareMitigated: response.headers.has("cf-mitigated") };
    } catch {
      return { status: null, cloudflareMitigated: false };
    }
  }
}
