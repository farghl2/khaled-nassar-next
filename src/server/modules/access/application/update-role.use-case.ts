import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { RoleDto, UpdateRoleRequestDto } from "@/shared/contracts/roles.contract";
import type { Permission } from "@/shared/vocabulary/permissions";
import { RoleNotFoundError } from "../domain/access-errors";
import { Role, resolveUpdatedPermissions } from "../domain/role";
import type { RoleRepository } from "./ports/role-repository.port";
import { toRoleDto } from "./role-dto";

/** Updates a non-owner role's names, descriptions, and permissions (spec 01 §4). */
export class UpdateRole {
  constructor(
    private readonly roles: RoleRepository,
    private readonly audit: AuditLog,
  ) {}

  async execute(actor: Actor, id: string, input: UpdateRoleRequestDto): Promise<RoleDto> {
    requirePermission(actor, "people");

    const existing = await this.roles.findById(id);
    if (!existing) throw new RoleNotFoundError();
    existing.assertEditable();

    const prevPermissions = new Set(existing.props.permissions);
    const nextPermissions =
      input.permissions !== undefined
        ? resolveUpdatedPermissions(existing.props.permissions, input.permissions as Permission[])
        : [...existing.props.permissions];
    const nextSet = new Set(nextPermissions);

    const updated = new Role({
      ...existing.props,
      nameAr: input.nameAr ?? existing.props.nameAr,
      nameEn: input.nameEn ?? existing.props.nameEn,
      descriptionAr: input.descriptionAr !== undefined ? input.descriptionAr : existing.props.descriptionAr,
      descriptionEn: input.descriptionEn !== undefined ? input.descriptionEn : existing.props.descriptionEn,
      permissions: nextPermissions,
    });

    await this.roles.save(updated);

    const addedPermissions = nextPermissions.filter((p) => !prevPermissions.has(p));
    const removedPermissions = existing.props.permissions.filter((p) => !nextSet.has(p));

    await this.audit.record({
      actorId: actor.id,
      action: "role_updated",
      entityType: "role",
      entityId: updated.id,
      details: {
        key: updated.props.key,
        addedPermissions,
        removedPermissions,
      },
    });

    return toRoleDto(updated);
  }
}
