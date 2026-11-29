import type { PermissionCatalogItemDto, PermissionGroupCatalogDto } from "@/shared/contracts/roles.contract";

export type PermissionToggleResult = {
  nextPermissions: string[];
  autoAdded: PermissionCatalogItemDto[];
  autoRemoved: PermissionCatalogItemDto[];
};

/**
 * Toggles a permission in the matrix, automatically adding its requirements
 * or removing permissions that depend on it.
 */
export function applyPermissionToggle(
  groups: readonly PermissionGroupCatalogDto[],
  current: readonly string[],
  targetKey: string,
  enabled: boolean,
): PermissionToggleResult {
  const allItems = groups.flatMap((g) => g.permissions);
  const byKey = new Map(allItems.map((item) => [item.key, item]));
  const result = new Set(current);
  const autoAdded: PermissionCatalogItemDto[] = [];
  const autoRemoved: PermissionCatalogItemDto[] = [];

  if (enabled) {
    const addWithRequirements = (key: string, isRoot: boolean) => {
      if (result.has(key)) return;
      result.add(key);
      const item = byKey.get(key);
      if (!item) return;
      if (!isRoot) autoAdded.push(item);
      for (const req of item.requires) addWithRequirements(req, false);
    };
    addWithRequirements(targetKey, true);
  } else {
    const removeWithDependents = (key: string, isRoot: boolean) => {
      if (!result.delete(key)) return;
      const item = byKey.get(key);
      if (!isRoot && item) autoRemoved.push(item);
      for (const candidate of allItems) {
        if (candidate.requires.includes(key)) removeWithDependents(candidate.key, false);
      }
    };
    removeWithDependents(targetKey, true);
  }

  return { nextPermissions: [...result], autoAdded, autoRemoved };
}
