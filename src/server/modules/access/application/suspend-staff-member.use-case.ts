import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { StaffMemberDto } from "@/shared/contracts/staff.contract";
import { OwnerProtectedError, RoleNotFoundError, StaffNotFoundError } from "../domain/access-errors";
import type { SessionRepository } from "./ports/session-repository.port";
import type { StaffRepository } from "./ports/staff-repository.port";
import { toStaffMemberView } from "./staff-member-view";

/** Suspends a staff member and immediately revokes all of their active sessions. */
export class SuspendStaffMember {
  constructor(
    private readonly staff: StaffRepository,
    private readonly sessions: SessionRepository,
    private readonly audit: AuditLog,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, staffId: string): Promise<StaffMemberDto> {
    requirePermission(actor, "people");

    const member = await this.staff.findById(staffId);
    if (!member) throw new StaffNotFoundError();

    const role = await this.staff.findRole(member.props.roleId);
    if (!role) throw new RoleNotFoundError();
    if (role.key === "owner") throw new OwnerProtectedError();

    member.suspend();
    await this.staff.save(member);
    await this.sessions.revokeAllForUser(member.id, this.clock.now());
    await this.audit.record({
      actorId: actor.id,
      action: "staff_suspended",
      entityType: "app_user",
      entityId: member.id,
    });

    return toStaffMemberView(member, role);
  }
}
