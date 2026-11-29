import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { StaffRoleSummaryDto } from "@/shared/contracts/staff.contract";
import type { StaffRepository } from "./ports/staff-repository.port";

/** Lists non-owner roles available for assigning to staff members. */
export class ListStaffRoles {
  constructor(private readonly staff: StaffRepository) {}

  async execute(actor: Actor): Promise<StaffRoleSummaryDto[]> {
    requirePermission(actor, "people");
    const roles = await this.staff.listRoles();
    return roles
      .filter((role) => role.key !== "owner")
      .map((role) => ({ id: role.id, key: role.key, nameAr: role.nameAr, nameEn: role.nameEn }));
  }
}
