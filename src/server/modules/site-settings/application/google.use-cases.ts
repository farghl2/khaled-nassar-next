import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { SecretBox } from "@/server/platform/crypto/secret-box.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import { FULL_SEARCH_CONSOLE_LEVELS, GA_CUSTOM_DIMENSIONS, type GoogleConnectionState } from "@/shared/vocabulary/google-connection";
import { parseServiceAccountKey, type ServiceAccountKey } from "../domain/google-key";
import { integrationsGroup, type IntegrationsValue } from "../domain/groups/integrations";
import type { GoogleKeyInfo, SettingsRepository, SiteSecretStore, SiteStatusStore } from "../domain/repositories";
import { normaliseValue } from "../domain/settings-value";
import { GoogleKeyInvalidError, GoogleKeyRejectedError, GoogleNotConfiguredError } from "../domain/site-settings-errors";
import type { GoogleApiCode, GoogleApis, GoogleCredentials, SearchConsole, ServiceAccountKeys, SubmissionCode } from "./ports/site-settings-ports";

/** site_secret and site_status keys (spec 08 §6). */
export const GOOGLE_KEY_SECRET = "google_service_account";
export const GOOGLE_CONNECTION_STATUS = "google_connection";
export const GOOGLE_LAST_SYNC_STATUS = "google_last_sync";

export type GoogleTestResult = {
  ga4: GoogleApiCode;
  customDimensions: { code: GoogleApiCode; missing: string[] };
  searchConsole: { code: GoogleApiCode; permissionLevel: string | null; canSubmitSitemaps: boolean };
  passed: boolean;
  testedAt: string;
};

export type GoogleConnectionView = {
  status: GoogleConnectionState;
  ids: IntegrationsValue;
  key: GoogleKeyInfo | null;
  lastTest: GoogleTestResult | null;
  lastSyncAt: string | null;
};

/** The connection state from the stored key and the last test of that key. */
export function connectionState(hasKey: boolean, lastTest: GoogleTestResult | null): GoogleConnectionState {
  if (!hasKey) return "not_connected";
  if (!lastTest) return "untested";
  return lastTest.passed ? "connected" : "failing";
}

async function readIds(settings: SettingsRepository): Promise<IntegrationsValue> {
  return normaliseValue(integrationsGroup, (await settings.find(integrationsGroup.key))?.value);
}

/**
 * Reads and opens the stored key. Shared by the use cases here and by spec 11 through GetGoogleCredentials.
 * Nothing that holds the private key is ever returned by a route or written to a log.
 */
export class GoogleKeyVault {
  constructor(
    private readonly secrets: SiteSecretStore,
    private readonly box: SecretBox,
  ) {}

  async info(): Promise<GoogleKeyInfo | null> {
    return (await this.secrets.get(GOOGLE_KEY_SECRET))?.publicInfo ?? null;
  }

  async credentials(): Promise<GoogleCredentials | null> {
    const stored = await this.secrets.get(GOOGLE_KEY_SECRET);
    if (!stored) return null;
    return JSON.parse(this.box.open(stored.ciphertext)) as GoogleCredentials;
  }

  seal(key: ServiceAccountKey): Uint8Array {
    return this.box.seal(JSON.stringify({ clientEmail: key.clientEmail, privateKey: key.privateKey, projectId: key.projectId } satisfies GoogleCredentials));
  }
}

/**
 * "Test connection" (spec 08 §4, F-J15): GA4 data, the T-GA-01 custom dimensions and Search Console, all at
 * once. It passes when GA4 data and Search Console answer; missing dimensions are listed, not failed.
 */
export class GoogleConnectionCheck {
  constructor(
    private readonly apis: GoogleApis,
    private readonly clock: ClockPort,
  ) {}

  async run(credentials: GoogleCredentials, ids: IntegrationsValue): Promise<GoogleTestResult> {
    const [ga4, dimensions, site] = await Promise.all([
      this.apis.runReport(credentials, ids.propertyId),
      this.apis.listCustomDimensions(credentials, ids.propertyId),
      this.apis.getSearchConsoleSite(credentials, ids.searchConsoleSite),
    ]);
    const present = new Set(dimensions.parameterNames);
    return {
      ga4,
      customDimensions: { code: dimensions.code, missing: dimensions.code === "ok" ? GA_CUSTOM_DIMENSIONS.filter((name) => !present.has(name)) : [] },
      searchConsole: {
        code: site.code,
        permissionLevel: site.permissionLevel,
        canSubmitSitemaps: site.code === "ok" && (FULL_SEARCH_CONSOLE_LEVELS as readonly string[]).includes(site.permissionLevel ?? ""),
      },
      passed: ga4 === "ok" && site.code === "ok",
      testedAt: this.clock.now().toISOString(),
    };
  }
}

/** The Google screen (spec 08 §4, GetGoogleConnection): ids, the key's public facts, last test and sync. Never the key. */
export class GetGoogleConnection {
  constructor(
    private readonly settings: SettingsRepository,
    private readonly vault: GoogleKeyVault,
    private readonly status: SiteStatusStore,
  ) {}

  async execute(actor: Actor): Promise<GoogleConnectionView> {
    requirePermission(actor, "siteIntegrations");
    const [ids, key, lastTest, lastSync] = await Promise.all([
      readIds(this.settings),
      this.vault.info(),
      this.status.get(GOOGLE_CONNECTION_STATUS) as Promise<GoogleTestResult | null>,
      this.status.get(GOOGLE_LAST_SYNC_STATUS) as Promise<{ at: string } | null>,
    ]);
    return { status: connectionState(key !== null, lastTest), ids, key, lastTest, lastSyncAt: lastSync?.at ?? null };
  }
}

/**
 * Upload or replace the service account key (spec 08 §2.14, §4). The first key is saved at once: the
 * journalist adds its email in Google afterwards. A replacement for a working key is saved only if the
 * test passes with it; otherwise the old key stays (`GoogleKeyRejected`).
 */
export class SaveGoogleKey {
  constructor(
    private readonly settings: SettingsRepository,
    private readonly secrets: SiteSecretStore,
    private readonly vault: GoogleKeyVault,
    private readonly keys: ServiceAccountKeys,
    private readonly check: GoogleConnectionCheck,
    private readonly status: SiteStatusStore,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly clock: ClockPort,
    private readonly read: GetGoogleConnection,
  ) {}

  async execute(actor: Actor, input: { key: string }): Promise<GoogleConnectionView> {
    requirePermission(actor, "siteIntegrations");
    const key = parseServiceAccountKey(input.key);
    const fingerprint = this.keys.fingerprint(key.privateKey);
    if (fingerprint === null) throw new GoogleKeyInvalidError();

    const existing = await this.vault.info();
    const lastTest = (await this.status.get(GOOGLE_CONNECTION_STATUS)) as GoogleTestResult | null;
    let test: GoogleTestResult | null = null;
    if (existing && lastTest?.passed) {
      test = await this.check.run(key, await readIds(this.settings));
      if (!test.passed) throw new GoogleKeyRejectedError(test);
    }

    await this.tx.run(async () => {
      const publicInfo: GoogleKeyInfo = { clientEmail: key.clientEmail, projectId: key.projectId, fingerprint, addedAt: this.clock.now().toISOString() };
      await this.secrets.put(GOOGLE_KEY_SECRET, { ciphertext: this.vault.seal(key), publicInfo, updatedBy: actor.id });
      // A new key starts untested, unless it was just tested to replace a working one.
      await this.status.put(GOOGLE_CONNECTION_STATUS, test);
      await this.audit.record({
        actorId: actor.id,
        action: existing ? "google_key_replaced" : "google_key_added",
        entityType: "site_secret",
        details: { fingerprint, clientEmail: key.clientEmail, ...(existing ? { previousFingerprint: existing.fingerprint } : {}) },
      });
    });
    return this.read.execute(actor);
  }
}

/** "Remove key" (spec 08 §4): the connection goes back to not connected. */
export class DeleteGoogleKey {
  constructor(
    private readonly secrets: SiteSecretStore,
    private readonly vault: GoogleKeyVault,
    private readonly status: SiteStatusStore,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
  ) {}

  async execute(actor: Actor): Promise<void> {
    requirePermission(actor, "siteIntegrations");
    const existing = await this.vault.info();
    if (!existing) return;
    await this.tx.run(async () => {
      await this.secrets.delete(GOOGLE_KEY_SECRET);
      await this.status.put(GOOGLE_CONNECTION_STATUS, null);
      await this.audit.record({ actorId: actor.id, action: "google_key_removed", entityType: "site_secret", details: { fingerprint: existing.fingerprint } });
    });
  }
}

/** "Test connection" (spec 08 §4, F-J15): needs the Property ID, the Search Console site and a key. */
export class TestGoogleConnection {
  constructor(
    private readonly settings: SettingsRepository,
    private readonly vault: GoogleKeyVault,
    private readonly check: GoogleConnectionCheck,
    private readonly status: SiteStatusStore,
  ) {}

  async execute(actor: Actor): Promise<GoogleTestResult> {
    requirePermission(actor, "siteIntegrations");
    const [ids, credentials] = await Promise.all([readIds(this.settings), this.vault.credentials()]);
    const missing = [ids.propertyId === "" ? "propertyId" : null, ids.searchConsoleSite === "" ? "searchConsoleSite" : null, credentials ? null : "key"].filter((field): field is string => field !== null);
    if (missing.length > 0 || !credentials) throw new GoogleNotConfiguredError(missing);
    const result = await this.check.run(credentials, ids);
    await this.status.put(GOOGLE_CONNECTION_STATUS, result);
    return result;
  }
}

/** For spec 11 (server only, not cached): the opened key and the ids, or null while there is no key. */
export class GetGoogleCredentials {
  constructor(
    private readonly settings: SettingsRepository,
    private readonly vault: GoogleKeyVault,
  ) {}

  async execute(): Promise<{ credentials: GoogleCredentials; ids: IntegrationsValue } | null> {
    const credentials = await this.vault.credentials();
    return credentials ? { credentials, ids: await readIds(this.settings) } : null;
  }
}

/** Spec 11: a report read Google successfully; the integrations screen shows it as "Last synced". */
export class RecordGoogleSync {
  constructor(private readonly status: SiteStatusStore) {}

  async execute(at: Date): Promise<void> {
    await this.status.put(GOOGLE_LAST_SYNC_STATUS, { at: at.toISOString() });
  }
}

/** The connection state alone, for the dashboard status and spec 11's "Not connected" notice. */
export class GetGoogleConnectionStatus {
  constructor(
    private readonly vault: GoogleKeyVault,
    private readonly status: SiteStatusStore,
  ) {}

  async execute(): Promise<GoogleConnectionState> {
    const [key, lastTest] = await Promise.all([this.vault.info(), this.status.get(GOOGLE_CONNECTION_STATUS) as Promise<GoogleTestResult | null>]);
    return connectionState(key !== null, lastTest);
  }
}

/** Search Console for "Submit again" (spec 08 §7): not connected without a key or a site; no permission on 403. */
export class GoogleSearchConsole implements SearchConsole {
  constructor(
    private readonly credentials: GetGoogleCredentials,
    private readonly apis: GoogleApis,
  ) {}

  async submitSitemap(sitemapUrl: string): Promise<SubmissionCode> {
    const connection = await this.credentials.execute();
    if (!connection || connection.ids.searchConsoleSite === "") return "not_connected";
    const code = await this.apis.submitSitemap(connection.credentials, connection.ids.searchConsoleSite, sitemapUrl);
    if (code === "ok") return "ok";
    return code === "no_access" ? "no_permission" : "failed";
  }
}
