import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { RoleDto } from "@/shared/contracts/roles.contract";
import type { RoleRepository } from "./ports/role-repository.port";
import { toRoleDto } from "./role-dto";

/** Lists all roles with their member counts (spec 01 §4). */
export class ListRoles {
  constructor(private readonly roles: RoleRepository) {}

  async execute(actor: Actor): Promise<RoleDto[]> {
    requirePermission(actor, "people");
    const list = await this.roles.findAll();
    return list.map(toRoleDto);
  }
}
