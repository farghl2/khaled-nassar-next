import type { RoleDto } from "@/shared/contracts/roles.contract";
import type { Role } from "../domain/role";

export function toRoleDto(role: Role): RoleDto {
  const p = role.props;
  return {
    id: p.id,
    key: p.key,
    nameAr: p.nameAr,
    nameEn: p.nameEn,
    descriptionAr: p.descriptionAr,
    descriptionEn: p.descriptionEn,
    isSystem: p.isSystem,
    isFixed: p.isFixed,
    memberCount: p.memberCount,
    permissions: [...p.permissions],
  };
}
