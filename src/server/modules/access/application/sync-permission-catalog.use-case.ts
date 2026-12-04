import { PERMISSION_CATALOG } from "../domain/permission-catalog";
import { ONE_TIME_GRANTS, OWNER_ROLE, READY_MADE_ROLES } from "../domain/ready-made-roles";
import type { AccessCatalogStore } from "./ports/access-catalog.port";

/**
 * Brings the database in line with the permission catalog in code (spec 01 §6). Runs on every deploy:
 * permissions and requirements always follow the code, the owner always has every permission,
 * ready-made roles are created once and then belong to the owner, and permissions added to a
 * ready-made role later reach existing databases once (ONE_TIME_GRANTS).
 */
export class SyncPermissionCatalog {
  constructor(private readonly store: AccessCatalogStore) {}

  async execute(): Promise<{ rolesCreated: string[]; grantsApplied: string[] }> {
    await this.store.replacePermissions(PERMISSION_CATALOG);
    await this.store.replaceRequirements(
      PERMISSION_CATALOG.flatMap((entry) => entry.requires.map((requiresKey) => ({ permissionKey: entry.key, requiresKey }))),
    );
    await this.store.upsertOwnerRole(OWNER_ROLE);

    const rolesCreated: string[] = [];
    for (const role of READY_MADE_ROLES) {
      if (await this.store.createRoleIfNeverSeeded(role)) rolesCreated.push(role.key);
    }

    const grantsApplied: string[] = [];
    for (const grant of ONE_TIME_GRANTS) {
      if (await this.store.applyGrantOnce(grant)) grantsApplied.push(grant.key);
    }
    return { rolesCreated, grantsApplied };
  }
}
