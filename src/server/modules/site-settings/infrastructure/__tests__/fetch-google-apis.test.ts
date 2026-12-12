import { generateKeyPairSync } from "node:crypto";
import { FetchGoogleApis, googleErrorCode, googleHostsAt } from "../fetch-google-apis";
import { NodeServiceAccountKeys } from "../node-service-account-keys";

const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
const credentials = { clientEmail: "site@project.iam.gserviceaccount.com", privateKey, projectId: "project" };
const hosts = googleHostsAt("http://google.test");

describe("googleErrorCode (spec 08 §4 result codes)", () => {
  it("tells the 403s apart and maps ids, keys and outages", () => {
    expect(googleErrorCode(403, { error: { status: "PERMISSION_DENIED", message: "Google Analytics Data API has not been used in project 1 before or it is disabled.", details: [{ reason: "SERVICE_DISABLED" }] } })).toBe("api_disabled");
    expect(googleErrorCode(403, { error: { status: "PERMISSION_DENIED", message: "User does not have sufficient permissions for this property." } })).toBe("no_access");
    expect(googleErrorCode(404, {})).toBe("not_found");
    expect(googleErrorCode(400, { error: { status: "INVALID_ARGUMENT", message: "Invalid property ID" } })).toBe("not_found");
    expect(googleErrorCode(401, {})).toBe("key_invalid");
    expect(googleErrorCode(503, {})).toBe("unavailable");
  });
});

describe("FetchGoogleApis", () => {
  it("signs in once per service account and sends the bearer token to each API", async () => {
    const calls: { url: string; init?: RequestInit }[] = [];
    const apis = new FetchGoogleApis(hosts, async (url, init) => {
      calls.push({ url: String(url), init });
      if (String(url).endsWith("/token")) return Response.json({ access_token: "token-1", expires_in: 3600 });
      if (String(url).includes("customDimensions")) return Response.json({ customDimensions: [{ parameterName: "content_id" }, { parameterName: "site_language" }] });
      if (String(url).includes("/sites/")) return Response.json({ siteUrl: "sc-domain:example.com", permissionLevel: "siteFullUser" });
      return Response.json({});
    });
    expect(await apis.runReport(credentials, "412345678")).toBe("ok");
    expect(await apis.listCustomDimensions(credentials, "412345678")).toEqual({ code: "ok", parameterNames: ["content_id", "site_language"] });
    expect(await apis.getSearchConsoleSite(credentials, "sc-domain:example.com")).toEqual({ code: "ok", permissionLevel: "siteFullUser" });
    expect(calls.filter((call) => call.url.endsWith("/token"))).toHaveLength(1);
    expect(calls.map((call) => call.url)).toContain("http://google.test/searchconsole/webmasters/v3/sites/sc-domain%3Aexample.com");
    expect(calls.map((call) => call.url)).toContain("http://google.test/analyticsdata/v1beta/properties/412345678:runReport");
    expect(new Headers(calls.at(-1)?.init?.headers).get("authorization")).toBe("Bearer token-1");
  });

  it("answers key_invalid when Google refuses the key, unavailable when it can't be reached", async () => {
    const refused = new FetchGoogleApis(hosts, async () => Response.json({ error: "invalid_grant" }, { status: 400 }));
    expect(await refused.runReport(credentials, "1")).toBe("key_invalid");
    const down = new FetchGoogleApis(hosts, async () => {
      throw new TypeError("fetch failed");
    });
    expect(await down.getSearchConsoleSite(credentials, "sc-domain:example.com")).toEqual({ code: "unavailable", permissionLevel: null });
    expect(await new FetchGoogleApis(hosts).runReport({ ...credentials, privateKey: "not a key" }, "1")).toBe("key_invalid");
  });
});

describe("NodeServiceAccountKeys", () => {
  it("gives the same 12-character fingerprint for the same key, and null for something else", () => {
    const keys = new NodeServiceAccountKeys();
    const fingerprint = keys.fingerprint(privateKey);
    expect(fingerprint).toMatch(/^[0-9a-f]{12}$/);
    expect(keys.fingerprint(privateKey)).toBe(fingerprint);
    expect(keys.fingerprint("-----BEGIN PRIVATE KEY-----\nnope\n-----END PRIVATE KEY-----")).toBeNull();
  });
});
