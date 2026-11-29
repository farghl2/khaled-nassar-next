import type { StaffMemberDto, StaffPaginationMetaDto } from "@/shared/contracts/staff.contract";
import type { StaffMember } from "../domain/staff-member";
import type { StaffRole } from "./ports/staff-repository.port";

export const DEFAULT_STAFF_PAGE_SIZE = 20;

export function toStaffMemberView(member: StaffMember, role: StaffRole): StaffMemberDto {
  const p = member.props;
  return {
    id: p.id,
    name: p.name,
    email: p.email,
    role: {
      id: role.id,
      key: role.key,
      nameAr: role.nameAr,
      nameEn: role.nameEn,
    },
    isOwner: role.key === "owner",
    status: p.status,
    mustChangePassword: p.mustChangePassword,
    twoFactorEnabled: p.twoFactorEnabled,
    accessEndsAt: p.accessEndsAt ? p.accessEndsAt.toISOString() : null,
    lastSignInAt: p.lastSignInAt ? p.lastSignInAt.toISOString() : null,
    lockedUntil: p.lockedUntil ? p.lockedUntil.toISOString() : null,
    removedAt: p.removedAt ? p.removedAt.toISOString() : null,
    createdAt: (p.createdAt ?? new Date(0)).toISOString(),
  };
}

export function buildPaginationMeta(page: number, pageSize: number, total: number): StaffPaginationMetaDto {
  return {
    page,
    pageSize,
    total,
    totalPages: total === 0 ? 0 : Math.ceil(total / pageSize),
  };
}
