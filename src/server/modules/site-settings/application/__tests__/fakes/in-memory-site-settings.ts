import type { SettingChange, SettingChangeRepository, SettingsRepository, SiteStatusStore, StoredSettings } from "../../../domain/repositories";
import type { ArticleLabel, MediaCheck, MediaPreview, SettingsMedia, SettingsTargets, StaffNames } from "../../ports/site-settings-ports";

export class InMemorySettingsRepository implements SettingsRepository {
  rows = new Map<string, StoredSettings>();
  saves = 0;

  async find(key: string) {
    const row = this.rows.get(key);
    return row ? structuredClone(row) : null;
  }

  async findMany(keys: readonly string[]) {
    return keys.flatMap((key) => (this.rows.has(key) ? [structuredClone(this.rows.get(key)!)] : []));
  }

  async save(input: Parameters<SettingsRepository["save"]>[0]) {
    if ((this.rows.get(input.key)?.version ?? 0) !== input.expectedVersion) return false;
    this.saves += 1;
    this.rows.set(input.key, { key: input.key, value: structuredClone(input.value), version: input.expectedVersion + 1, updatedAt: input.now, updatedBy: input.updatedBy });
    return true;
  }
}

export class InMemorySettingChanges implements SettingChangeRepository {
  entries: SettingChange[] = [];

  async append(change: SettingChange) {
    this.entries.push(structuredClone(change));
  }

  async find(id: string) {
    return this.entries.find((entry) => entry.id === id) ?? null;
  }

  async list(input: { keys: readonly string[]; page: number; pageSize: number }) {
    const matching = this.entries.filter((entry) => input.keys.includes(entry.settingKey)).reverse();
    return { items: matching.slice((input.page - 1) * input.pageSize, input.page * input.pageSize), total: matching.length };
  }
}

/** Media by id: a check result and a preview. Unknown ids are not found. */
export class FakeSettingsMedia implements SettingsMedia {
  checks = new Map<string, MediaCheck>();
  usage: { ownerId: string; role: string; mediaIds: string[] }[] = [];

  ready(id: string, warnings: string[] = []) {
    this.checks.set(id, { ok: true, warnings });
  }

  async checkImage(mediaId: string): Promise<MediaCheck> {
    return this.checks.get(mediaId) ?? { ok: false, reason: "not_found" };
  }

  async recordUsage(ownerId: string, role: string, mediaIds: readonly string[]) {
    this.usage.push({ ownerId, role, mediaIds: [...mediaIds] });
  }

  async previews(mediaIds: readonly string[]) {
    return new Map<string, MediaPreview>(mediaIds.filter((id) => this.checks.get(id)?.ok).map((id) => [id, { url: `https://media.test/${id}.webp`, width: 800, height: 800 }]));
  }
}

export class FakeStaffNames implements StaffNames {
  async names(userIds: readonly string[]) {
    return new Map(userIds.map((id) => [id, `Name of ${id}`]));
  }
}

/** Sections and pages that exist, by id. */
export class FakeSettingsTargets implements SettingsTargets {
  sections = new Set<string>();
  pages = new Set<string>();

  async missingSections(sectionIds: readonly string[]) {
    return sectionIds.filter((id) => !this.sections.has(id));
  }

  async missingPages(pageIds: readonly string[]) {
    return pageIds.filter((id) => !this.pages.has(id));
  }

  /** Articles that exist, with the languages they are published in. */
  articleLabels = new Map<string, ArticleLabel>();

  async articles(articleIds: readonly string[]) {
    return new Map(articleIds.flatMap((id) => (this.articleLabels.has(id) ? [[id, this.articleLabels.get(id) as ArticleLabel] as const] : [])));
  }
}

export class InMemorySiteStatus implements SiteStatusStore {
  rows = new Map<string, unknown>();

  async get(key: string) {
    return this.rows.has(key) ? structuredClone(this.rows.get(key)) : null;
  }

  async put(key: string, value: unknown) {
    this.rows.set(key, structuredClone(value));
  }

  async putIfMissing(key: string, value: unknown) {
    if (!this.rows.has(key)) this.rows.set(key, structuredClone(value));
    return this.get(key);
  }
}
