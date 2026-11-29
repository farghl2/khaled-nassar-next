import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import { OwnerProtectedError, StaffNotFoundError } from "../domain/access-errors";
import type { SessionRepository } from "./ports/session-repository.port";
import type { StaffRepository } from "./ports/staff-repository.port";

/** Permanently removes a staff member (keeps the row for authorship attribution) and revokes all sessions. */
export class RemoveStaffMember {
  constructor(
    private readonly staff: StaffRepository,
    private readonly sessions: SessionRepository,
    private readonly audit: AuditLog,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, staffId: string): Promise<void> {
    requirePermission(actor, "people");

    const member = await this.staff.findById(staffId);
    if (!member) throw new StaffNotFoundError();

    const role = await this.staff.findRole(member.props.roleId);
    if (role?.key === "owner") throw new OwnerProtectedError();

    const now = this.clock.now();
    member.remove(now);
    await this.staff.save(member);
    await this.sessions.revokeAllForUser(member.id, now);
    await this.audit.record({
      actorId: actor.id,
      action: "staff_removed",
      entityType: "app_user",
      entityId: member.id,
    });
  }
}
