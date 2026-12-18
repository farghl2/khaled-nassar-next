import { createSign } from "node:crypto";

/** A service account key, opened (spec 08 §2.14). */
export type GoogleCredentials = { clientEmail: string; privateKey: string; projectId: string };

/** What a Google call came back with, in the words the dashboard shows (spec 08 §4). */
export type GoogleApiCode = "ok" | "no_access" | "not_found" | "api_disabled" | "key_invalid" | "unavailable";

/** Where each Google API lives. E2E tests point all of them at a local stand-in with `GOOGLE_API_BASE_URL`. */
export type GoogleHosts = { token: string; analyticsData: string; analyticsAdmin: string; searchConsole: string };

export const GOOGLE_HOSTS: GoogleHosts = {
  token: "https://oauth2.googleapis.com/token",
  analyticsData: "https://analyticsdata.googleapis.com",
  analyticsAdmin: "https://analyticsadmin.googleapis.com",
  searchConsole: "https://searchconsole.googleapis.com",
};

/** Every API behind one base URL (`{base}/token`, `{base}/analyticsdata/…`): the E2E stand-in. */
export function googleHostsAt(base: string): GoogleHosts {
  const root = base.replace(/\/$/, "");
  return { token: `${root}/token`, analyticsData: `${root}/analyticsdata`, analyticsAdmin: `${root}/analyticsadmin`, searchConsole: `${root}/searchconsole` };
}

const SCOPES = ["https://www.googleapis.com/auth/analytics.readonly", "https://www.googleapis.com/auth/webmasters"].join(" ");
const DEFAULT_TIMEOUT_MS = 10_000;

const base64Url = (input: string | Buffer) => Buffer.from(input).toString("base64url");

/** A signed service account assertion (RFC 7523): RS256 with the key's private part, valid for an hour. */
export function signServiceAccountJwt(credentials: GoogleCredentials, audience: string, nowSeconds: number): string {
  const header = base64Url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = base64Url(JSON.stringify({ iss: credentials.clientEmail, scope: SCOPES, aud: audience, iat: nowSeconds, exp: nowSeconds + 3600 }));
  const signature = createSign("RSA-SHA256").update(`${header}.${claims}`).sign(credentials.privateKey);
  return `${header}.${claims}.${base64Url(signature)}`;
}

/**
 * Google's error answer as a result code (spec 08 §4): a disabled API, no access, a wrong id, a bad key,
 * or Google unavailable. The body's `status` and `message` tell 403s apart.
 */
export function googleErrorCode(status: number, body: unknown): GoogleApiCode {
  const error = (typeof body === "object" && body !== null ? (body as { error?: unknown }).error : null) as { status?: string; message?: string; details?: { reason?: string }[] } | string | null;
  const text = typeof error === "string" ? error : `${error?.status ?? ""} ${error?.message ?? ""} ${(error?.details ?? []).map((detail) => detail.reason ?? "").join(" ")}`;
  if (status === 401 || /invalid_grant|invalid_client|UNAUTHENTICATED/i.test(text)) return "key_invalid";
  if (status === 403 && /SERVICE_DISABLED|accessNotConfigured|has not been used|is disabled/i.test(text)) return "api_disabled";
  if (status === 403) return "no_access";
  if (status === 404 || (status === 400 && /INVALID_ARGUMENT|not found|invalid/i.test(text))) return "not_found";
  return "unavailable";
}

export type GoogleAnswer = { ok: true; json: unknown } | { ok: false; code: Exclude<GoogleApiCode, "ok"> };

/**
 * Signed calls to the Google REST APIs with fetch, shared by the connection test (spec 08) and the
 * analytics reports (spec 11). One access token per instance and service account, renewed a minute early.
 */
export class GoogleClient {
  private readonly tokens = new Map<string, { token: string; expiresAt: number }>();

  constructor(
    readonly hosts: GoogleHosts = GOOGLE_HOSTS,
    private readonly send: typeof fetch = fetch,
    private readonly nowSeconds: () => number = () => Math.floor(Date.now() / 1000),
  ) {}

  private async token(credentials: GoogleCredentials): Promise<{ token: string } | { code: Exclude<GoogleApiCode, "ok"> }> {
    const cached = this.tokens.get(credentials.clientEmail);
    if (cached && cached.expiresAt > this.nowSeconds() + 60) return { token: cached.token };
    let assertion: string;
    try {
      assertion = signServiceAccountJwt(credentials, this.hosts.token, this.nowSeconds());
    } catch {
      return { code: "key_invalid" };
    }
    try {
      const response = await this.send(this.hosts.token, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }).toString(),
        signal: AbortSignal.timeout(DEFAULT_TIMEOUT_MS),
      });
      const json = (await response.json().catch(() => ({}))) as { access_token?: string; expires_in?: number };
      if (!response.ok || !json.access_token) return { code: response.status >= 500 ? "unavailable" : "key_invalid" };
      this.tokens.set(credentials.clientEmail, { token: json.access_token, expiresAt: this.nowSeconds() + (json.expires_in ?? 3600) });
      return { token: json.access_token };
    } catch {
      return { code: "unavailable" };
    }
  }

  async call(credentials: GoogleCredentials, url: string, init: { method: string; body?: unknown; timeoutMs?: number }): Promise<GoogleAnswer> {
    const signedIn = await this.token(credentials);
    if ("code" in signedIn) return { ok: false, code: signedIn.code };
    try {
      const response = await this.send(url, {
        method: init.method,
        headers: { authorization: `Bearer ${signedIn.token}`, ...(init.body !== undefined ? { "content-type": "application/json" } : {}) },
        ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
        signal: AbortSignal.timeout(init.timeoutMs ?? DEFAULT_TIMEOUT_MS),
      });
      const json: unknown = await response.json().catch(() => ({}));
      if (response.ok) return { ok: true, json };
      const code = googleErrorCode(response.status, json);
      return { ok: false, code: code === "ok" ? "unavailable" : code };
    } catch {
      return { ok: false, code: "unavailable" };
    }
  }
}
