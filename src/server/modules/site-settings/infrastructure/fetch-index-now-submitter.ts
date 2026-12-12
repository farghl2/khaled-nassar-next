import type { IndexNowSubmitter, SubmissionCode } from "../application/ports/site-settings-ports";

/**
 * IndexNow for "Submit again" (spec 08 §7): one POST per batch, with the key file at /indexnow-key.txt
 * (the protocol allows any `keyLocation` on the same host). The answer code is kept for the SEO screen.
 */
export class FetchIndexNowSubmitter implements IndexNowSubmitter {
  constructor(
    private readonly siteUrl: string,
    private readonly post: typeof fetch = fetch,
  ) {}

  async submit(key: string, urls: readonly string[]): Promise<SubmissionCode> {
    if (urls.length === 0) return "ok";
    try {
      const response = await this.post("https://api.indexnow.org/indexnow", {
        method: "POST",
        headers: { "content-type": "application/json; charset=utf-8" },
        body: JSON.stringify({ host: new URL(this.siteUrl).host, key, keyLocation: new URL("/indexnow-key.txt", this.siteUrl).toString(), urlList: urls }),
        signal: AbortSignal.timeout(10_000),
      });
      // 200 and 202 both mean received; 403 means the key file wasn't found or didn't match.
      return response.ok ? "ok" : response.status === 403 ? "no_permission" : "failed";
    } catch {
      return "failed";
    }
  }
}

/** Search Console until the Google connection exists (spec 08 slice 9): every sitemap is "not connected". */
export class NotConnectedSearchConsole {
  async submitSitemap(): Promise<SubmissionCode> {
    return "not_connected";
  }
}
