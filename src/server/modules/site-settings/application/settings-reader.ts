import type { SettingsGroup, SettingsValue } from "../domain/settings-group";
import type { SettingsRepository, StoredSettings } from "../domain/repositories";
import { normaliseValue } from "../domain/settings-value";
import type { SettingsMedia, StaffNames } from "./ports/site-settings-ports";
import type { SettingsGroupView } from "./settings-views";

export type CurrentSettings = { value: SettingsValue; version: number; stored: StoredSettings | null };

/** Reads groups (default when never saved) and builds what the screens get. */
export class SettingsReader {
  constructor(
    private readonly settings: SettingsRepository,
    private readonly media: SettingsMedia,
    private readonly staff: StaffNames,
  ) {}

  async current(group: SettingsGroup): Promise<CurrentSettings> {
    const stored = await this.settings.find(group.key);
    return { value: normaliseValue(group, stored?.value), version: stored?.version ?? 0, stored };
  }

  async view(group: SettingsGroup, current: CurrentSettings, warnings: string[] = []): Promise<SettingsGroupView> {
    const mediaIds = group.mediaFields.map(({ field }) => current.value[field]).filter((id): id is string => typeof id === "string");
    const [previews, names] = await Promise.all([
      mediaIds.length > 0 ? this.media.previews(mediaIds) : Promise.resolve(new Map()),
      current.stored?.updatedBy ? this.staff.names([current.stored.updatedBy]) : Promise.resolve(new Map<string, string>()),
    ]);
    const updatedById = current.stored?.updatedBy ?? null;
    return {
      key: group.key,
      value: current.value,
      version: current.version,
      updatedAt: current.stored?.updatedAt?.toISOString() ?? null,
      updatedBy: updatedById ? { id: updatedById, name: names.get(updatedById) ?? "" } : null,
      media: Object.fromEntries(previews),
      warnings,
    };
  }
}
