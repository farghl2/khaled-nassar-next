import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { RoleDto } from "@/shared/contracts/roles.contract";
import { RoleNotFoundError } from "../domain/access-errors";
import type { RoleRepository } from "./ports/role-repository.port";
import { toRoleDto } from "./role-dto";

/** Loads one role with its member count (spec 01 §4). */
export class GetRole {
  constructor(private readonly roles: RoleRepository) {}

  async execute(actor: Actor, id: string): Promise<RoleDto> {
    requirePermission(actor, "people");
    const role = await this.roles.findById(id);
    if (!role) throw new RoleNotFoundError();
    return toRoleDto(role);
  }
}
