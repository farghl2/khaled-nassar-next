import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { IdGenerator } from "@/server/platform/ids/id-generator.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { CreateRoleRequestDto, RoleDto } from "@/shared/contracts/roles.contract";
import type { Permission } from "@/shared/vocabulary/permissions";
import { RoleNotFoundError } from "../domain/access-errors";
import { Role, buildRoleKey } from "../domain/role";
import type { RoleRepository } from "./ports/role-repository.port";
import { toRoleDto } from "./role-dto";

/** Creates a custom role, empty or copied from an existing non-owner role (spec 01 §4). */
export class CreateRole {
  constructor(
    private readonly roles: RoleRepository,
    private readonly ids: IdGenerator,
    private readonly audit: AuditLog,
  ) {}

  async execute(actor: Actor, input: CreateRoleRequestDto): Promise<RoleDto> {
    requirePermission(actor, "people");

    let basePermissions = input.permissions as Permission[];
    if (input.copyFromRoleId) {
      const source = await this.roles.findById(input.copyFromRoleId);
      if (!source) throw new RoleNotFoundError();
      source.assertCopyable();
      if (basePermissions.length === 0) {
        basePermissions = [...source.props.permissions];
      }
    }

    const key = await this.uniqueKey(buildRoleKey(input.nameEn));
    const role = Role.createCustom({
      id: this.ids.newId(),
      key,
      nameAr: input.nameAr,
      nameEn: input.nameEn,
      descriptionAr: input.descriptionAr ?? null,
      descriptionEn: input.descriptionEn ?? null,
      permissions: basePermissions,
    });

    await this.roles.create(role);
    await this.audit.record({
      actorId: actor.id,
      action: "role_created",
      entityType: "role",
      entityId: role.id,
      details: {
        key: role.props.key,
        copyFromRoleId: input.copyFromRoleId ?? null,
        permissions: role.props.permissions,
      },
    });

    return toRoleDto(role);
  }

  private async uniqueKey(base: string): Promise<string> {
    if (!(await this.roles.findByKey(base))) return base;
    let suffix = 2;
    while (await this.roles.findByKey(`${base}-${suffix}`)) {
      suffix += 1;
    }
    return `${base}-${suffix}`;
  }
}
