import type { GoogleApiCode, GoogleApis, GoogleCredentials } from "../application/ports/site-settings-ports";
import { GOOGLE_HOSTS, GoogleClient, type GoogleHosts } from "@/server/platform/google/google-client";

export { GOOGLE_HOSTS, googleErrorCode, googleHostsAt, signServiceAccountJwt, type GoogleHosts } from "@/server/platform/google/google-client";

/** The connection test's Google calls (spec 08 §4), over the shared signed client. */
export class FetchGoogleApis implements GoogleApis {
  private readonly client: GoogleClient;

  constructor(hosts: GoogleHosts = GOOGLE_HOSTS, send: typeof fetch = fetch, nowSeconds?: () => number) {
    this.client = new GoogleClient(hosts, send, nowSeconds);
  }

  private get hosts(): GoogleHosts {
    return this.client.hosts;
  }

  private call(credentials: GoogleCredentials, url: string, init: { method: string; body?: unknown }) {
    return this.client.call(credentials, url, init);
  }

  async runReport(credentials: GoogleCredentials, propertyId: string): Promise<GoogleApiCode> {
    const answer = await this.call(credentials, `${this.hosts.analyticsData}/v1beta/properties/${encodeURIComponent(propertyId)}:runReport`, {
      method: "POST",
      body: { dateRanges: [{ startDate: "yesterday", endDate: "yesterday" }], metrics: [{ name: "screenPageViews" }], limit: 1 },
    });
    return answer.ok ? "ok" : answer.code;
  }

  async listCustomDimensions(credentials: GoogleCredentials, propertyId: string): Promise<{ code: GoogleApiCode; parameterNames: string[] }> {
    const answer = await this.call(credentials, `${this.hosts.analyticsAdmin}/v1beta/properties/${encodeURIComponent(propertyId)}/customDimensions?pageSize=200`, { method: "GET" });
    if (!answer.ok) return { code: answer.code, parameterNames: [] };
    const dimensions = (answer.json as { customDimensions?: { parameterName?: string }[] }).customDimensions ?? [];
    return { code: "ok", parameterNames: dimensions.flatMap((dimension) => (dimension.parameterName ? [dimension.parameterName] : [])) };
  }

  async getSearchConsoleSite(credentials: GoogleCredentials, site: string): Promise<{ code: GoogleApiCode; permissionLevel: string | null }> {
    const answer = await this.call(credentials, `${this.hosts.searchConsole}/webmasters/v3/sites/${encodeURIComponent(site)}`, { method: "GET" });
    if (!answer.ok) return { code: answer.code, permissionLevel: null };
    return { code: "ok", permissionLevel: (answer.json as { permissionLevel?: string }).permissionLevel ?? null };
  }

  async submitSitemap(credentials: GoogleCredentials, site: string, sitemapUrl: string): Promise<GoogleApiCode> {
    const answer = await this.call(credentials, `${this.hosts.searchConsole}/webmasters/v3/sites/${encodeURIComponent(site)}/sitemaps/${encodeURIComponent(sitemapUrl)}`, { method: "PUT" });
    return answer.ok ? "ok" : answer.code;
  }
}
