import type { Permission } from "@/shared/vocabulary/permissions";
import type { PermissionCatalogEntry } from "../../domain/permission-catalog";
import type { OneTimeGrant, RoleDefinition } from "../../domain/ready-made-roles";

export type PermissionRequirementPair = { permissionKey: Permission; requiresKey: Permission };

/** Where the permission catalog and the seeded roles are stored. */
export interface AccessCatalogStore {
  /** Inserts or updates every entry; removes permissions no longer in the catalog. */
  replacePermissions(entries: readonly PermissionCatalogEntry[]): Promise<void>;
  replaceRequirements(pairs: readonly PermissionRequirementPair[]): Promise<void>;
  /** Creates the owner role if missing and sets its permissions to exactly these. */
  upsertOwnerRole(role: RoleDefinition): Promise<void>;
  /**
   * Creates a ready-made role only if it was never seeded before, so the owner's edits and
   * deletions survive later deploys. Returns true when it created the role.
   */
  createRoleIfNeverSeeded(role: RoleDefinition): Promise<boolean>;
  /**
   * Applies a grant the first time it is seen (and remembers it, applied or not): adds the permission
   * to the role if the role exists and holds `onlyIfRoleHas`. Returns true when it added the permission.
   */
  applyGrantOnce(grant: OneTimeGrant): Promise<boolean>;
}
