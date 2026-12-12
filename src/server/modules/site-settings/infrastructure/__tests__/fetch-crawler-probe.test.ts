import { FetchCrawlerProbe } from "../fetch-crawler-probe";

describe("FetchCrawlerProbe", () => {
  it("sends the crawler's token as the user agent and reports the status and Cloudflare's mark", async () => {
    const calls: { url: string; init?: RequestInit }[] = [];
    const probe = new FetchCrawlerProbe(async (url, init) => {
      calls.push({ url: String(url), init });
      return new Response("blocked", { status: 403, headers: { "cf-mitigated": "challenge" } });
    });
    expect(await probe.fetchAs("PerplexityBot", "https://example.com/ar")).toEqual({ status: 403, cloudflareMitigated: true });
    expect(new Headers(calls[0]?.init?.headers).get("user-agent")).toContain("PerplexityBot");
  });

  it("answers no status on a timeout or network error", async () => {
    const probe = new FetchCrawlerProbe(async () => {
      throw new DOMException("timed out", "TimeoutError");
    });
    expect(await probe.fetchAs("Bingbot", "https://example.com/ar")).toEqual({ status: null, cloudflareMitigated: false });
  });
});
