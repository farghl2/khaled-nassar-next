import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { StaffMemberDto } from "@/shared/contracts/staff.contract";
import { OwnerProtectedError, RoleNotFoundError, StaffNotFoundError, StaffRemovedError } from "../domain/access-errors";
import type { StaffRepository } from "./ports/staff-repository.port";
import { toStaffMemberView } from "./staff-member-view";

/** Reactivates a suspended staff member (cannot reactivate a permanently removed account). */
export class ReactivateStaffMember {
  constructor(
    private readonly staff: StaffRepository,
    private readonly audit: AuditLog,
  ) {}

  async execute(actor: Actor, staffId: string): Promise<StaffMemberDto> {
    requirePermission(actor, "people");

    const member = await this.staff.findById(staffId);
    if (!member) throw new StaffNotFoundError();

    const role = await this.staff.findRole(member.props.roleId);
    if (!role) throw new RoleNotFoundError();
    if (role.key === "owner") throw new OwnerProtectedError();
    if (member.props.removedAt !== null) throw new StaffRemovedError();

    member.reactivate();
    await this.staff.save(member);
    await this.audit.record({
      actorId: actor.id,
      action: "staff_reactivated",
      entityType: "app_user",
      entityId: member.id,
    });

    return toStaffMemberView(member, role);
  }
}
