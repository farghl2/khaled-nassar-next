import type { Permission } from "@/shared/vocabulary/permissions";
import type { PermissionCatalogEntry } from "../../../domain/permission-catalog";
import type { OneTimeGrant, RoleDefinition } from "../../../domain/ready-made-roles";
import type { AccessCatalogStore, PermissionRequirementPair } from "../../ports/access-catalog.port";

type StoredRole = { key: string; isFixed: boolean; permissions: readonly Permission[] };

export class InMemoryAccessCatalog implements AccessCatalogStore {
  permissions: PermissionCatalogEntry[] = [];
  requirements: PermissionRequirementPair[] = [];
  roles = new Map<string, StoredRole>();
  private everSeeded = new Set<string>();

  markEverSeeded(key: string): void {
    this.everSeeded.add(key);
  }

  async replacePermissions(entries: readonly PermissionCatalogEntry[]): Promise<void> {
    this.permissions = [...entries];
  }

  async replaceRequirements(pairs: readonly PermissionRequirementPair[]): Promise<void> {
    this.requirements = [...pairs];
  }

  async upsertOwnerRole(role: RoleDefinition): Promise<void> {
    this.roles.set(role.key, { key: role.key, isFixed: true, permissions: [...role.permissions] });
  }

  async createRoleIfNeverSeeded(role: RoleDefinition): Promise<boolean> {
    if (this.everSeeded.has(role.key)) return false;
    this.everSeeded.add(role.key);
    this.roles.set(role.key, { key: role.key, isFixed: false, permissions: [...role.permissions] });
    return true;
  }

  private grantsSeen = new Set<string>();

  async applyGrantOnce(grant: OneTimeGrant): Promise<boolean> {
    if (this.grantsSeen.has(grant.key)) return false;
    this.grantsSeen.add(grant.key);
    const role = this.roles.get(grant.roleKey);
    if (!role || !role.permissions.includes(grant.onlyIfRoleHas) || role.permissions.includes(grant.permission)) return false;
    this.roles.set(grant.roleKey, { ...role, permissions: [...role.permissions, grant.permission] });
    return true;
  }
}
