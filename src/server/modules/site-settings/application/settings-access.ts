import { can, requirePermission, type Actor } from "@/server/platform/permissions/actor";
import { findSettingsGroup, settingsGroups } from "../domain/settings-registry";
import type { SettingsGroup } from "../domain/settings-group";
import { SettingsGroupNotFoundError } from "../domain/site-settings-errors";

/** The group for a key the actor may edit; unknown key → 404, missing permission → 403. */
export function editableGroup(actor: Actor, key: string): SettingsGroup {
  const group = findSettingsGroup(key);
  if (!group) throw new SettingsGroupNotFoundError();
  requirePermission(actor, group.permission);
  return group;
}

/** Groups whose permission the actor holds; empty means "no Settings" in the menu. */
export function editableGroups(actor: Actor): SettingsGroup[] {
  return settingsGroups().filter((group) => can(actor, group.permission));
}
