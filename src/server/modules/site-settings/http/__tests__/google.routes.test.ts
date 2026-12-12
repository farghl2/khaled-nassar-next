import { generateKeyPairSync } from "node:crypto";
import type { ActorResolver } from "@/server/platform/permissions/actor-resolver.port";
import { UnauthenticatedError } from "@/server/platform/errors/application-errors";
import { buildOpenApiDocument } from "@/server/platform/openapi/openapi-registry";
import type { IntegrationSettings } from "@/shared/contracts/site-settings.contract";
import { GA_CUSTOM_DIMENSIONS } from "@/shared/vocabulary/google-connection";
import type { IntegrationsValue } from "../../domain/groups/integrations";
import { DeleteGoogleKey, GetGoogleConnection, GoogleConnectionCheck, GoogleKeyVault, SaveGoogleKey, TestGoogleConnection } from "../../application/google.use-cases";
import { InMemorySiteSecrets, InMemorySiteStatus, ReversibleSecretBox, ScriptedGoogleApis } from "../../application/__tests__/fakes/in-memory-site-settings";
import { actorWith, owner, siteSettingsKit, socialOnly } from "../../application/__tests__/site-settings-test-kit";
import { createDeleteGoogleKeyHandler, createGetGoogleConnectionHandler, createSaveGoogleKeyHandler, createTestGoogleConnectionHandler } from "../google.routes";
import { createSaveSettingsGroupHandler } from "../settings.routes";
import "../google.openapi";
import "../settings.openapi";

const SITE = "http://localhost:3000";
const ACTORS = { owner, socialOnly, google: actorWith(["siteIntegrations"], "u-google") };
const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
const KEY_FILE = JSON.stringify({ type: "service_account", project_id: "project", private_key: privateKey, client_email: "site@project.iam.gserviceaccount.com" });
const PRIVATE_BODY = privateKey.split("\n")[1]!;

function routes() {
  const k = siteSettingsKit();
  const secrets = new InMemorySiteSecrets();
  const status = new InMemorySiteStatus();
  const apis = new ScriptedGoogleApis();
  apis.dimensions = [...GA_CUSTOM_DIMENSIONS];
  const vault = new GoogleKeyVault(secrets, new ReversibleSecretBox());
  const check = new GoogleConnectionCheck(apis, k.clock);
  const read = new GetGoogleConnection(k.settings, vault, status);
  const tx = { run: <T>(work: () => Promise<T>) => work() };
  const resolver: ActorResolver = {
    async resolve(request: Request) {
      const name = request.headers.get("x-test-actor");
      if (name === "nobody") throw new UnauthenticatedError();
      return ACTORS[(name ?? "owner") as keyof typeof ACTORS];
    },
  };
  const r = () => resolver;
  return {
    k,
    apis,
    saveIds: createSaveSettingsGroupHandler(() => k.save, r),
    get: createGetGoogleConnectionHandler(() => read, r),
    saveKey: createSaveGoogleKeyHandler(() => new SaveGoogleKey(k.settings, secrets, vault, { fingerprint: () => "abcdef012345" }, check, status, k.audit, tx, k.clock, read), r),
    deleteKey: createDeleteGoogleKeyHandler(() => new DeleteGoogleKey(secrets, vault, status, k.audit, tx), r),
    test: createTestGoogleConnectionHandler(() => new TestGoogleConnection(k.settings, vault, check, status), r),
  };
}

const send = (method: string, path: string, body: unknown, actor = "google") =>
  new Request(`${SITE}${path}`, { method, headers: { "x-test-actor": actor, Origin: SITE, "Content-Type": "application/json" }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
const get = (path: string, actor = "google") => new Request(`${SITE}${path}`, { headers: { "x-test-actor": actor } });
const ids = { measurementId: "G-ABC123XYZ", propertyId: "412345678", searchConsoleSite: "sc-domain:example.com" };

describe("Google connection routes (spec 08 §5)", () => {
  it("keeps the integrations contract and the domain value the same shape", () => {
    expectTypeOf<IntegrationSettings>().toEqualTypeOf<IntegrationsValue>();
  });

  it("PUT /api/settings/integrations checks the id formats", async () => {
    const r = routes();
    const key = { params: Promise.resolve({ key: "integrations" }) };
    expect((await r.saveIds(send("PUT", "/api/settings/integrations", { value: { ...ids, measurementId: "UA-1234" }, version: 0 }), key)).status).toBe(422);
    expect((await r.saveIds(send("PUT", "/api/settings/integrations", { value: { ...ids, searchConsoleSite: "example.com" }, version: 0 }), key)).status).toBe(422);
    expect((await r.saveIds(send("PUT", "/api/settings/integrations", { value: ids, version: 0 }), key)).status).toBe(200);
  });

  it("uploads a key, tests the connection, removes the key; nothing returned holds the key", async () => {
    const r = routes();
    await r.saveIds(send("PUT", "/api/settings/integrations", { value: ids, version: 0 }), { params: Promise.resolve({ key: "integrations" }) });
    const conflict = await r.test(send("POST", "/api/settings/integrations/google/test", {}));
    expect(conflict.status).toBe(409);
    expect((await conflict.json()).error.code).toBe("GOOGLE_NOT_CONFIGURED");

    const saved = await r.saveKey(send("PUT", "/api/settings/integrations/google/key", { key: KEY_FILE }));
    const savedText = await saved.text();
    expect(saved.status).toBe(200);
    expect(JSON.parse(savedText).data).toMatchObject({ status: "untested", key: { clientEmail: "site@project.iam.gserviceaccount.com" } });

    r.apis.access.set(`ga:${ids.propertyId}`, "no_access");
    const tested = await r.test(send("POST", "/api/settings/integrations/google/test", {}));
    expect((await tested.json()).data).toMatchObject({ ga4: "no_access", passed: false });
    const viewText = await (await r.get(get("/api/settings/integrations/google"))).text();
    expect(JSON.parse(viewText).data.status).toBe("failing");

    for (const text of [savedText, viewText, JSON.stringify(r.k.audit.entries)]) {
      expect(text).not.toContain(PRIVATE_BODY);
      expect(text).not.toMatch(/private_?key|ciphertext/i);
    }

    expect((await r.deleteKey(send("DELETE", "/api/settings/integrations/google/key", undefined))).status).toBe(204);
    expect((await (await r.get(get("/api/settings/integrations/google"))).json()).data.status).toBe("not_connected");
  });

  it("refuses a file that isn't a key with GOOGLE_KEY_INVALID, and an empty body with VALIDATION_FAILED", async () => {
    const r = routes();
    const invalid = await r.saveKey(send("PUT", "/api/settings/integrations/google/key", { key: '{"type":"authorized_user"}' }));
    expect((await invalid.json()).error.code).toBe("GOOGLE_KEY_INVALID");
    expect((await (await r.saveKey(send("PUT", "/api/settings/integrations/google/key", {}))).json()).error.code).toBe("VALIDATION_FAILED");
  });

  it("needs siteIntegrations, a session and our origin", async () => {
    const r = routes();
    expect((await r.get(get("/api/settings/integrations/google", "socialOnly"))).status).toBe(403);
    expect((await r.get(get("/api/settings/integrations/google", "nobody"))).status).toBe(401);
    const foreign = new Request(`${SITE}/api/settings/integrations/google/key`, { method: "DELETE", headers: { "x-test-actor": "google", Origin: "https://evil.example" } });
    expect((await r.deleteKey(foreign)).status).toBe(403);
  });

  it("has no response schema that could hold the key (spec 08 §5)", () => {
    const document = JSON.stringify(buildOpenApiDocument().components?.schemas ?? {});
    expect(document).not.toMatch(/"(private_key|privateKey|ciphertext)"/);
  });
});
