import type { IndexNowClient } from "../application/ports/article-ports";

/**
 * IndexNow (T-AI-05): one POST with every changed URL, after the response. Failures are logged only;
 * search engines also read the sitemaps.
 */
export class FetchIndexNowClient implements IndexNowClient {
  constructor(
    private readonly key: string,
    private readonly siteUrl: string,
    private readonly post: typeof fetch = fetch,
  ) {}

  async submit(urls: readonly string[]): Promise<void> {
    if (urls.length === 0) return;
    const host = new URL(this.siteUrl).host;
    try {
      const response = await this.post("https://api.indexnow.org/indexnow", {
        method: "POST",
        headers: { "content-type": "application/json; charset=utf-8" },
        body: JSON.stringify({ host, key: this.key, keyLocation: new URL("/indexnow-key.txt", this.siteUrl).toString(), urlList: urls }),
      });
      if (!response.ok) console.warn("IndexNow answered", response.status);
    } catch (error) {
      console.warn("IndexNow failed", error);
    }
  }
}
