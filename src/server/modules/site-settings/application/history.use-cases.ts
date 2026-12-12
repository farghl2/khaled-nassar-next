import { ApplicationError } from "@/server/platform/errors/application-errors";
import { can, requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { PageRevision } from "../domain/page";
import type { PageRevisionRepository, SettingChange, SettingChangeRepository } from "../domain/repositories";
import { findSettingsGroup } from "../domain/settings-registry";
import { pickFields, restoredValue } from "../domain/settings-value";
import { RestoreInvalidError, SettingsHistoryEntryNotFoundError } from "../domain/site-settings-errors";
import type { StaffNames } from "./ports/site-settings-ports";
import { editableGroups } from "./settings-access";
import type { SettingsReader } from "./settings-reader";
import type { HistoryEntryDetailView, HistoryEntryView, SettingsGroupView } from "./settings-views";
import type { SettingsWriter } from "./settings-writer";

export type ListSettingsHistoryInput = { key?: string; page: number; pageSize: number };
export type HistoryPage = { items: HistoryEntryView[]; meta: { page: number; pageSize: number; total: number } };

/** "Brand colour, Site name" in the reader's dashboard language. */
function labelFor(entry: SettingChange, language: "ar" | "en"): string {
  const labels = findSettingsGroup(entry.settingKey)?.fieldLabels ?? {};
  return entry.changedPaths.map((field) => labels[field]?.[language] ?? field).join(language === "ar" ? "، " : ", ");
}

async function toViews(entries: readonly SettingChange[], actor: Actor, staff: StaffNames): Promise<HistoryEntryView[]> {
  const names = entries.length > 0 ? await staff.names(entries.map((entry) => entry.changedBy)) : new Map<string, string>();
  return entries.map((entry) => ({
    id: entry.id,
    settingKey: entry.settingKey,
    changedPaths: entry.changedPaths,
    label: labelFor(entry, actor.dashboardLanguage),
    version: entry.version,
    restoredFromId: entry.restoredFromId,
    changedBy: { id: entry.changedBy, name: names.get(entry.changedBy) ?? "" },
    createdAt: entry.createdAt.toISOString(),
  }));
}

/** The "Pages" group of the history filter: page publishes, unpublishes and restores. */
export const PAGES_HISTORY_KEY = "pages";

const PAGE_ACTION_LABELS = {
  published: { ar: "نشر", en: "Published" },
  unpublished: { ar: "إلغاء نشر", en: "Unpublished" },
  restored: { ar: "استرجاع", en: "Restored" },
} as const;

async function pageViews(revisions: readonly PageRevision[], actor: Actor, staff: StaffNames): Promise<HistoryEntryView[]> {
  const names = revisions.length > 0 ? await staff.names(revisions.map((revision) => revision.createdBy)) : new Map<string, string>();
  const language = actor.dashboardLanguage;
  return revisions.map((revision) => {
    const title = language === "ar" ? revision.snapshot.titleAr || revision.snapshot.titleEn : revision.snapshot.titleEn || revision.snapshot.titleAr;
    return {
      id: revision.id,
      settingKey: PAGES_HISTORY_KEY,
      changedPaths: [revision.action],
      label: `${PAGE_ACTION_LABELS[revision.action][language]}: ${title}`,
      version: 0,
      restoredFromId: null,
      changedBy: { id: revision.createdBy, name: names.get(revision.createdBy) ?? "" },
      createdAt: revision.createdAt.toISOString(),
      page: { pageId: revision.pageId, revisionId: revision.id, action: revision.action, title },
    };
  });
}

/**
 * Change history of the groups the actor may edit, newest first (A-SITE-08), with page publish events
 * for actors with `sitePages` (§3.2). Both lists are read up to this page and merged by date.
 */
export class ListSettingsHistory {
  constructor(
    private readonly changes: SettingChangeRepository,
    private readonly staff: StaffNames,
    private readonly pageRevisions?: PageRevisionRepository,
  ) {}

  async execute(actor: Actor, input: ListSettingsHistoryInput): Promise<HistoryPage> {
    const keys = editableGroups(actor)
      .map((group) => group.key as string)
      .filter((key) => input.key === undefined || key === input.key);
    const withPages = this.pageRevisions !== undefined && can(actor, "sitePages") && (input.key === undefined || input.key === PAGES_HISTORY_KEY);
    const meta = { page: input.page, pageSize: input.pageSize };
    if (!withPages) {
      if (keys.length === 0) return { items: [], meta: { ...meta, total: 0 } };
      const { items, total } = await this.changes.list({ keys, page: input.page, pageSize: input.pageSize });
      return { items: await toViews(items, actor, this.staff), meta: { ...meta, total } };
    }
    const upTo = input.page * input.pageSize;
    const [settings, revisions, revisionCount] = await Promise.all([
      keys.length > 0 ? this.changes.list({ keys, page: 1, pageSize: upTo }) : Promise.resolve({ items: [], total: 0 }),
      this.pageRevisions!.latest(upTo),
      this.pageRevisions!.count(),
    ]);
    const merged = [...(await toViews(settings.items, actor, this.staff)), ...(await pageViews(revisions, actor, this.staff))]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice((input.page - 1) * input.pageSize, upTo);
    return { items: merged, meta: { ...meta, total: settings.total + revisionCount } };
  }
}

/** The entry's group, which the actor must be able to edit. */
async function entryFor(changes: SettingChangeRepository, actor: Actor, id: string) {
  const entry = await changes.find(id);
  const group = entry ? findSettingsGroup(entry.settingKey) : null;
  if (!entry || !group) throw new SettingsHistoryEntryNotFoundError();
  requirePermission(actor, group.permission);
  return { entry, group };
}

export class GetSettingsHistoryEntry {
  constructor(
    private readonly changes: SettingChangeRepository,
    private readonly staff: StaffNames,
  ) {}

  async execute(actor: Actor, id: string): Promise<HistoryEntryDetailView> {
    const { entry } = await entryFor(this.changes, actor, id);
    const [view] = await toViews([entry], actor, this.staff);
    return { ...view!, before: pickFields(entry.before, entry.changedPaths), after: pickFields(entry.after, entry.changedPaths) };
  }
}

export type RestoreResult = SettingsGroupView & { alreadyLikeThis: boolean };

/**
 * Field-level restore (spec 08 §2.2, §3.2): the entry's changed fields go back to their old values on top
 * of today's value, through the normal save. If today's rules refuse it, nothing changes.
 */
export class RestoreSettingsChange {
  constructor(
    private readonly changes: SettingChangeRepository,
    private readonly reader: SettingsReader,
    private readonly writer: SettingsWriter,
  ) {}

  async execute(actor: Actor, id: string): Promise<RestoreResult> {
    const { entry, group } = await entryFor(this.changes, actor, id);
    const current = await this.reader.current(group);
    const value = restoredValue(current.value, entry);
    try {
      const result = await this.writer.write(actor, { group, value, version: current.version, restoredFromId: entry.id });
      return { ...(await this.reader.view(group, result.current, result.warnings)), alreadyLikeThis: !result.changed };
    } catch (error) {
      if (error instanceof ApplicationError && error.kind === "invalid") {
        throw new RestoreInvalidError(error.fieldErrors ?? {}, error.message);
      }
      throw error;
    }
  }
}
