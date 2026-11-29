import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { PermissionGroupCatalogDto } from "@/shared/contracts/roles.contract";
import { PERMISSIONS, type PermissionGroup } from "@/shared/vocabulary/permissions";
import { PERMISSION_CATALOG } from "../domain/permission-catalog";

/** Returns the permission catalog grouped in matrix order (spec 01 §4). */
export class ListPermissions {
  async execute(actor: Actor): Promise<PermissionGroupCatalogDto[]> {
    requirePermission(actor, "people");

    const groups = Object.keys(PERMISSIONS) as PermissionGroup[];
    return groups.map((group) => ({
      group,
      permissions: PERMISSION_CATALOG.filter((entry) => entry.group === group).map((entry) => ({
        key: entry.key,
        group: entry.group,
        nameAr: entry.nameAr,
        nameEn: entry.nameEn,
        descriptionAr: entry.descriptionAr,
        descriptionEn: entry.descriptionEn,
        sensitive: entry.sensitive,
        requires: [...entry.requires],
        position: entry.position,
      })),
    }));
  }
}
