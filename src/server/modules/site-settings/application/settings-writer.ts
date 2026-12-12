import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { PageRevalidator } from "@/server/platform/cache-revalidation/page-revalidator.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import type { IdGenerator } from "@/server/platform/ids/id-generator.port";
import type { Actor } from "@/server/platform/permissions/actor";
import type { SettingChangeRepository, SettingsRepository } from "../domain/repositories";
import type { Bilingual, SettingsGroup, SettingsValue } from "../domain/settings-group";
import { findSettingsGroup } from "../domain/settings-registry";
import { changedPaths } from "../domain/settings-value";
import { SettingsChangedError, SettingsReferenceInvalidError } from "../domain/site-settings-errors";
import type { ArticleLabel, SettingsMedia, SettingsTargets } from "./ports/site-settings-ports";
import type { CurrentSettings, SettingsReader } from "./settings-reader";

export type WriteRequest = {
  group: SettingsGroup;
  value: SettingsValue;
  /** The version the person loaded. */
  version: number;
  confirmation?: string;
  restoredFromId?: string;
};

export type WriteResult = { current: CurrentSettings; changed: boolean; warnings: string[] };

/**
 * The one way a group is written, for saves and restores (spec 08 §4, SaveSettingsGroup steps 2 to 8):
 * version check, rules, references, changed fields, then value + history + audit in one transaction,
 * media usage, and the group's cache tags refreshed after commit.
 */
export class SettingsWriter {
  constructor(
    private readonly settings: SettingsRepository,
    private readonly changes: SettingChangeRepository,
    private readonly reader: SettingsReader,
    private readonly media: SettingsMedia,
    private readonly targets: SettingsTargets,
    private readonly revalidator: PageRevalidator,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly clock: ClockPort,
    private readonly ids: IdGenerator,
  ) {}

  async write(actor: Actor, request: WriteRequest): Promise<WriteResult> {
    const { group } = request;
    const result = await this.tx.run(async () => {
      const current = await this.reader.current(group);
      if (request.version !== current.version) throw new SettingsChangedError();
      const now = this.clock.now();
      const after = group.tidy ? group.tidy(request.value) : request.value;
      const siteNames = group.needsSiteNames ? await this.siteNames() : undefined;
      group.check(after, {
        before: current.value,
        ...(request.confirmation !== undefined ? { confirmation: request.confirmation } : {}),
        ...(siteNames ? { siteNames } : {}),
        now,
      });
      const paths = changedPaths(current.value, after);
      if (paths.length === 0) return { current, changed: false, warnings: [] };
      await this.checkTargets(group, after, paths);
      const warnings = [...(group.warnings?.(after) ?? []), ...(await this.checkMedia(group, after, paths))];

      const saved = await this.settings.save({ key: group.key, value: after, expectedVersion: current.version, updatedBy: actor.id, now });
      if (!saved) throw new SettingsChangedError();
      const version = current.version + 1;
      await this.changes.append({
        id: this.ids.newId(),
        settingKey: group.key,
        changedPaths: paths,
        before: current.value,
        after,
        version,
        restoredFromId: request.restoredFromId ?? null,
        changedBy: actor.id,
        createdAt: now,
      });
      await this.audit.record({
        actorId: actor.id,
        action: request.restoredFromId ? "settings_restored" : "settings_updated",
        entityType: "site_setting",
        details: { key: group.key, changedPaths: paths, ...(request.restoredFromId ? { restoredFromId: request.restoredFromId } : {}) },
      });
      for (const { field, role } of group.mediaFields) {
        if (paths.includes(field)) await this.media.recordUsage(group.mediaOwnerId, role, typeof after[field] === "string" ? [after[field]] : []);
      }
      const stored = { key: group.key, value: after, version, updatedAt: now, updatedBy: actor.id };
      return { current: { value: after, version, stored }, changed: true, warnings };
    });
    if (result.changed) await this.revalidator.revalidate(group.tags);
    return result;
  }

  private async siteNames(): Promise<Bilingual> {
    const identity = findSettingsGroup("identity");
    const value = identity ? (await this.reader.current(identity)).value : {};
    const names = value.siteName as Bilingual | undefined;
    return names ?? { ar: "", en: "" };
  }

  /** Sections, pages and articles in a changed field must exist (spec 08 §4 step 4). */
  private async checkTargets(group: SettingsGroup, value: SettingsValue, paths: readonly string[]): Promise<void> {
    const references = group.references?.(value);
    if (!references || !paths.includes(references.field)) return;
    const articleIds = references.articleIds ? [...references.articleIds.ar, ...references.articleIds.en] : [];
    const [sections, pages, articles] = await Promise.all([
      references.sectionIds.length > 0 ? this.targets.missingSections(references.sectionIds) : Promise.resolve([]),
      references.pageIds.length > 0 ? this.targets.missingPages(references.pageIds) : Promise.resolve([]),
      articleIds.length > 0 ? this.targets.articles(articleIds) : Promise.resolve(new Map<string, ArticleLabel>()),
    ]);
    if (sections.length > 0 || pages.length > 0) throw new SettingsReferenceInvalidError(references.field, "not_found");
    // Each article must be published in the language it is listed under.
    const unpublished = (["ar", "en"] as const).some((language) => references.articleIds?.[language].some((id) => !articles.get(id)?.publishedIn.includes(language)));
    if (unpublished) throw new SettingsReferenceInvalidError(references.field, "not_found");
  }

  /** Changed media fields must point to ready images (spec 08 §4 step 4). Unchanged ones aren't checked again. */
  private async checkMedia(group: SettingsGroup, value: SettingsValue, paths: readonly string[]): Promise<string[]> {
    const warnings: string[] = [];
    for (const { field, role } of group.mediaFields) {
      const mediaId = value[field];
      if (!paths.includes(field) || typeof mediaId !== "string") continue;
      const check = await this.media.checkImage(mediaId, role);
      if (!check.ok) throw new SettingsReferenceInvalidError(field, check.reason);
      warnings.push(...check.warnings);
    }
    return warnings;
  }
}
