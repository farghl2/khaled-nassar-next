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
