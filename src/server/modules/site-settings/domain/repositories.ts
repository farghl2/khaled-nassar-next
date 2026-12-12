import type { Page, PageKind, PageRevision } from "./page";
import type { SettingsValue } from "./settings-group";

/** A saved group. `version` is 0 for a group never saved (the code default applies). */
export type StoredSettings = {
  key: string;
  value: SettingsValue;
  version: number;
  updatedAt: Date | null;
  updatedBy: string | null;
};

export interface SettingsRepository {
  find(key: string): Promise<StoredSettings | null>;
  findMany(keys: readonly string[]): Promise<StoredSettings[]>;
  /**
   * Writes the value only if the stored version is still `expectedVersion` (0: no row yet), and sets
   * `expectedVersion + 1`. Returns false when someone saved first (spec 08 §2.3).
   */
  save(input: { key: string; value: SettingsValue; expectedVersion: number; updatedBy: string; now: Date }): Promise<boolean>;
}

/** One effective save (spec 08 §3.2). Never edited or deleted. */
export type SettingChange = {
  id: string;
  settingKey: string;
  changedPaths: string[];
  before: SettingsValue;
  after: SettingsValue;
  version: number;
  restoredFromId: string | null;
  changedBy: string;
  createdAt: Date;
};

export interface SettingChangeRepository {
  append(change: SettingChange): Promise<void>;
  find(id: string): Promise<SettingChange | null>;
  /** Newest first, only the given groups. */
  list(input: { keys: readonly string[]; page: number; pageSize: number }): Promise<{ items: SettingChange[]; total: number }>;
}

/**
 * Machine-written state outside the history (spec 08 §6, `site_status`): the IndexNow key, the last
 * sitemap submission, later the Google connection and crawler checks.
 */
export interface SiteStatusStore {
  get(key: string): Promise<unknown>;
  put(key: string, value: unknown): Promise<void>;
  /** Writes only when there is no row yet; returns the stored value either way (two first visits agree). */
  putIfMissing(key: string, value: unknown): Promise<unknown>;
}

/** A secret's safe facts, shown on the screen and kept next to the sealed value (spec 08 §2.14). */
export type GoogleKeyInfo = { clientEmail: string; projectId: string; fingerprint: string; addedAt: string };

export type StoredSecret = { ciphertext: Uint8Array; publicInfo: GoogleKeyInfo; updatedBy: string | null; updatedAt: Date };

/**
 * Sealed secrets (`site_secret`, spec 08 §2.14): never in the settings history, never in a response.
 * Today one key: `google_service_account`.
 */
export interface SiteSecretStore {
  get(key: string): Promise<StoredSecret | null>;
  put(key: string, secret: { ciphertext: Uint8Array; publicInfo: GoogleKeyInfo; updatedBy: string }): Promise<void>;
  delete(key: string): Promise<void>;
}

/** Static pages (spec 08 §3.3). Deleted pages stay as rows: their slugs stay reserved. */
export interface PageRepository {
  findById(id: string): Promise<Page | null>;
  /** Live pages (not deleted). */
  listLive(): Promise<Page[]>;
  findLiveByKind(kind: PageKind): Promise<Page | null>;
  /** A public page by the slug readers use (the published snapshot's). */
  findPublicBySlug(slug: string): Promise<Page | null>;
  /** Is the slug used by another page, as its slug or as its published slug, deleted pages included? */
  isSlugUsed(slug: string, exceptId?: string): Promise<boolean>;
  save(page: Page): Promise<void>;
}

export interface PageRevisionRepository {
  append(revision: PageRevision): Promise<void>;
  find(id: string): Promise<PageRevision | null>;
  /** Newest first. */
  listForPage(pageId: string, input: { page: number; pageSize: number }): Promise<{ items: PageRevision[]; total: number }>;
  /** The newest `limit` revisions of every page: the "Pages" entries of the change history (§3.2). */
  latest(limit: number): Promise<PageRevision[]>;
  count(): Promise<number>;
}
