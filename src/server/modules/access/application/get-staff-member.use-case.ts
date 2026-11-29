import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { StaffMemberDto } from "@/shared/contracts/staff.contract";
import { StaffNotFoundError } from "../domain/access-errors";
import type { StaffRepository } from "./ports/staff-repository.port";
import { toStaffMemberView } from "./staff-member-view";

/** Loads one staff member's profile and status. */
export class GetStaffMember {
  constructor(private readonly staff: StaffRepository) {}

  async execute(actor: Actor, staffId: string): Promise<StaffMemberDto> {
    requirePermission(actor, "people");

    const member = await this.staff.findById(staffId);
    if (!member) throw new StaffNotFoundError();

    const role = (await this.staff.findRole(member.props.roleId)) ?? {
      id: member.props.roleId,
      key: "unknown",
      nameAr: "غير معروف",
      nameEn: "Unknown",
      permissions: [],
    };
    return toStaffMemberView(member, role);
  }
}
