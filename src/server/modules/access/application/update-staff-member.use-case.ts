import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { StaffMemberDto } from "@/shared/contracts/staff.contract";
import { OwnerProtectedError, RoleNotFoundError, StaffNotFoundError } from "../domain/access-errors";
import type { StaffRepository } from "./ports/staff-repository.port";
import { toStaffMemberView } from "./staff-member-view";

export type UpdateStaffInput = {
  name?: string;
  roleId?: string;
  accessEndsAt?: Date | null;
};

/** Updates a staff member's name, role, or access end date. Role changes take effect on the next request. */
export class UpdateStaffMember {
  constructor(
    private readonly staff: StaffRepository,
    private readonly audit: AuditLog,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, staffId: string, input: UpdateStaffInput): Promise<StaffMemberDto> {
    requirePermission(actor, "people");

    const member = await this.staff.findById(staffId);
    if (!member) throw new StaffNotFoundError();

    const currentRole = await this.staff.findRole(member.props.roleId);
    if (!currentRole) throw new RoleNotFoundError();

    if (currentRole.key === "owner" && ((input.roleId !== undefined && input.roleId !== member.props.roleId) || input.accessEndsAt !== undefined)) {
      throw new OwnerProtectedError();
    }

    let nextRole = currentRole;
    if (input.roleId !== undefined && input.roleId !== member.props.roleId) {
      const candidate = await this.staff.findRole(input.roleId);
      if (!candidate) throw new RoleNotFoundError();
      if (candidate.key === "owner") throw new OwnerProtectedError();
      nextRole = candidate;
    }

    const trimmedName = input.name !== undefined ? input.name.trim() : undefined;
    member.updateDetails({ name: trimmedName, roleId: input.roleId, accessEndsAt: input.accessEndsAt }, this.clock.now());
    await this.staff.save(member);

    await this.audit.record({
      actorId: actor.id,
      action: "staff_updated",
      entityType: "app_user",
      entityId: member.id,
      details: {
        ...(trimmedName !== undefined ? { name: trimmedName } : {}),
        ...(input.roleId !== undefined ? { roleKey: nextRole.key } : {}),
        ...(input.accessEndsAt !== undefined ? { accessEndsAt: input.accessEndsAt?.toISOString() ?? null } : {}),
      },
    });

    return toStaffMemberView(member, nextRole);
  }
}
