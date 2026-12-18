import { PermissionDeniedError } from "@/server/platform/errors/application-errors";
import { GA_CUSTOM_DIMENSIONS } from "@/shared/vocabulary/google-connection";
import { INTEGRATIONS_DEFAULTS } from "../../domain/groups/integrations";
import { GoogleKeyInvalidError, GoogleKeyRejectedError, GoogleNotConfiguredError } from "../../domain/site-settings-errors";
import {
  DeleteGoogleKey,
  GetGoogleConnection,
  GetGoogleConnectionStatus,
  GetGoogleCredentials,
  GOOGLE_CONNECTION_STATUS,
  GOOGLE_KEY_SECRET,
  GoogleConnectionCheck,
  GoogleKeyVault,
  GoogleSearchConsole,
  SaveGoogleKey,
  TestGoogleConnection,
} from "../google.use-cases";
import { GetSiteStatus } from "../site-status.use-case";
import { InMemorySiteSecrets, InMemorySiteStatus, ReversibleSecretBox, ScriptedGoogleApis } from "./fakes/in-memory-site-settings";
import { actorWith, owner, siteSettingsKit, socialOnly } from "./site-settings-test-kit";

const IDS = { measurementId: "G-ABC123XYZ", propertyId: "412345678", searchConsoleSite: "sc-domain:example.com" };
const PEM = "-----BEGIN PRIVATE KEY-----\nMIIfake\n-----END PRIVATE KEY-----\n";
const keyFile = (email = "site@project.iam.gserviceaccount.com", privateKey = PEM) =>
  JSON.stringify({ type: "service_account", project_id: "project", private_key_id: "kid", private_key: privateKey, client_email: email });
const integrationsOnly = actorWith(["siteIntegrations"], "u-google");

function googleKit() {
  const k = siteSettingsKit();
  const secrets = new InMemorySiteSecrets();
  const status = new InMemorySiteStatus();
  const apis = new ScriptedGoogleApis();
  apis.dimensions = [...GA_CUSTOM_DIMENSIONS];
  const vault = new GoogleKeyVault(secrets, new ReversibleSecretBox());
  const check = new GoogleConnectionCheck(apis, k.clock);
  const keys = { fingerprint: (pem: string) => (pem.includes("BEGIN PRIVATE KEY") ? `fp${pem.length}`.padEnd(12, "0").slice(0, 12) : null) };
  const read = new GetGoogleConnection(k.settings, vault, status);
  return {
    ...k,
    secrets,
    status,
    apis,
    read,
    saveKey: new SaveGoogleKey(k.settings, secrets, vault, keys, check, status, k.audit, { run: (work) => work() }, k.clock, read),
    deleteKey: new DeleteGoogleKey(secrets, vault, status, k.audit, { run: (work) => work() }),
    test: new TestGoogleConnection(k.settings, vault, check, status),
    credentials: new GetGoogleCredentials(k.settings, vault),
    connectionStatus: new GetGoogleConnectionStatus(vault, status),
    async saveIds(ids = IDS) {
      await k.save.execute(owner, { key: "integrations", value: ids, version: k.settings.rows.get("integrations")?.version ?? 0 });
    },
  };
}

describe("the integrations group (ids only, spec 08 §2.14)", () => {
  it("saves the three ids, refreshes settings:integrations and keeps them in the history", async () => {
    const k = googleKit();
    await k.saveIds();
    expect(k.revalidator.tags.at(-1)).toBe("settings:integrations");
    expect(k.changes.entries[0]?.after).toEqual(IDS);
  });

  it("starts empty", async () => {
    const view = await googleKit().read.execute(owner);
    expect(view).toEqual({ status: "not_connected", ids: INTEGRATIONS_DEFAULTS, key: null, lastTest: null, lastSyncAt: null });
  });
});

describe("SaveGoogleKey", () => {
  it("refuses what isn't a service account key, without echoing it", async () => {
    const k = googleKit();
    for (const text of ["not json", "{}", JSON.stringify({ type: "authorized_user", client_email: "a@b.c", private_key: PEM, project_id: "p" }), keyFile("x@y.iam.gserviceaccount.com", "secret")]) {
      const error = await k.saveKey.execute(owner, { key: text }).catch((caught: unknown) => caught);
      expect(error).toBeInstanceOf(GoogleKeyInvalidError);
      expect((error as Error).message).not.toContain(text);
    }
    expect(k.secrets.rows.size).toBe(0);
  });

  it("saves the first key at once, sealed, untested; the screen shows its email and fingerprint only", async () => {
    const k = googleKit();
    const view = await k.saveKey.execute(owner, { key: keyFile() });
    expect(view.status).toBe("untested");
    expect(view.key).toMatchObject({ clientEmail: "site@project.iam.gserviceaccount.com", projectId: "project", addedAt: "2026-12-12T10:00:00.000Z" });
    expect(JSON.stringify(view)).not.toContain("PRIVATE KEY");
    const stored = k.secrets.rows.get(GOOGLE_KEY_SECRET);
    expect(new TextDecoder().decode(stored?.ciphertext)).not.toContain("PRIVATE KEY");
    expect(k.audit.entries.at(-1)).toMatchObject({ action: "google_key_added", details: { fingerprint: view.key?.fingerprint } });
    expect(JSON.stringify(k.audit.entries)).not.toContain("PRIVATE KEY");
    expect(k.changes.entries).toHaveLength(0);
  });

  it("keeps a working key when the replacement fails the test, and swaps it when the test passes", async () => {
    const k = googleKit();
    await k.saveIds();
    await k.saveKey.execute(owner, { key: keyFile() });
    expect((await k.test.execute(owner)).passed).toBe(true);

    k.apis.access.set(`new@project.iam.gserviceaccount.com|ga:${IDS.propertyId}`, "no_access");
    const rejected = await k.saveKey.execute(owner, { key: keyFile("new@project.iam.gserviceaccount.com") }).catch((caught: unknown) => caught);
    expect(rejected).toBeInstanceOf(GoogleKeyRejectedError);
    expect((await k.read.execute(owner)).key?.clientEmail).toBe("site@project.iam.gserviceaccount.com");

    k.apis.access.clear();
    const view = await k.saveKey.execute(owner, { key: keyFile("new@project.iam.gserviceaccount.com") });
    expect(view.key?.clientEmail).toBe("new@project.iam.gserviceaccount.com");
    expect(view.status).toBe("connected");
    expect(k.audit.entries.at(-1)?.action).toBe("google_key_replaced");
  });

  it("replaces a key that never worked without testing it", async () => {
    const k = googleKit();
    await k.saveKey.execute(owner, { key: keyFile() });
    const view = await k.saveKey.execute(owner, { key: keyFile("other@project.iam.gserviceaccount.com") });
    expect(view.key?.clientEmail).toBe("other@project.iam.gserviceaccount.com");
    expect(k.apis.usedKeys).toEqual([]);
  });

  it("needs siteIntegrations", async () => {
    await expect(googleKit().saveKey.execute(socialOnly, { key: keyFile() })).rejects.toBeInstanceOf(PermissionDeniedError);
  });
});

describe("TestGoogleConnection", () => {
  it("needs the Property ID, the Search Console site and a key", async () => {
    const k = googleKit();
    const error = await k.test.execute(owner).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(GoogleNotConfiguredError);
    expect((error as GoogleNotConfiguredError).missing).toEqual(["propertyId", "searchConsoleSite", "key"]);
  });

  it("reports each check and the missing custom dimensions, and keeps the result", async () => {
    const k = googleKit();
    await k.saveIds();
    await k.saveKey.execute(integrationsOnly, { key: keyFile() });
    k.apis.dimensions = ["content_id", "site_language"];
    k.apis.permissionLevel = "siteRestrictedUser";
    const result = await k.test.execute(integrationsOnly);
    expect(result).toMatchObject({
      ga4: "ok",
      customDimensions: { code: "ok", missing: ["content_type", "section", "story_file", "publish_date", "has_translation", "percent", "channel", "placement", "brief_date", "item_position", "from", "to"] },
      searchConsole: { code: "ok", permissionLevel: "siteRestrictedUser", canSubmitSitemaps: false },
      passed: true,
      testedAt: "2026-12-12T10:00:00.000Z",
    });
    expect(k.status.rows.get(GOOGLE_CONNECTION_STATUS)).toEqual(result);
    expect(await k.connectionStatus.execute()).toBe("connected");
  });

  it("fails on no access, a wrong id or a disabled API", async () => {
    const k = googleKit();
    await k.saveIds();
    await k.saveKey.execute(owner, { key: keyFile() });
    k.apis.access.set(`ga:${IDS.propertyId}`, "api_disabled");
    k.apis.access.set(`sc:${IDS.searchConsoleSite}`, "no_access");
    const result = await k.test.execute(owner);
    expect(result).toMatchObject({ ga4: "api_disabled", searchConsole: { code: "no_access", canSubmitSitemaps: false }, customDimensions: { missing: [] }, passed: false });
    expect((await k.read.execute(owner)).status).toBe("failing");
  });
});

describe("DeleteGoogleKey, credentials for spec 11, site status", () => {
  it("removes the key and the connection; spec 11 then gets null", async () => {
    const k = googleKit();
    await k.saveIds();
    await k.saveKey.execute(owner, { key: keyFile() });
    expect(await k.credentials.execute()).toEqual({ credentials: { clientEmail: "site@project.iam.gserviceaccount.com", privateKey: PEM, projectId: "project" }, ids: IDS });
    await k.deleteKey.execute(owner);
    expect(await k.credentials.execute()).toBeNull();
    expect((await k.read.execute(owner)).status).toBe("not_connected");
    expect(k.audit.entries.at(-1)?.action).toBe("google_key_removed");
  });

  it("puts the connection state in the dashboard's site status", async () => {
    const k = googleKit();
    await k.saveIds();
    await k.saveKey.execute(owner, { key: keyFile() });
    await k.test.execute(owner);
    expect((await new GetSiteStatus({ indexable: true }, k.settings, k.connectionStatus).execute(socialOnly)).googleConnection).toBe("connected");
  });
});

describe("GoogleSearchConsole for Submit again", () => {
  it("is not connected without a key, submits with one, and reads 403 as no permission", async () => {
    const k = googleKit();
    const console = new GoogleSearchConsole(k.credentials, k.apis);
    expect(await console.submitSitemap("https://example.com/sitemap.xml")).toBe("not_connected");
    await k.saveIds();
    await k.saveKey.execute(owner, { key: keyFile() });
    expect(await console.submitSitemap("https://example.com/sitemap.xml")).toBe("ok");
    expect(k.apis.submitted).toEqual(["https://example.com/sitemap.xml"]);
    k.apis.access.set(`sc:${IDS.searchConsoleSite}`, "no_access");
    expect(await console.submitSitemap("https://example.com/sitemap.xml")).toBe("no_permission");
    k.apis.access.set(`sc:${IDS.searchConsoleSite}`, "unavailable");
    expect(await console.submitSitemap("https://example.com/sitemap.xml")).toBe("failed");
  });
});
