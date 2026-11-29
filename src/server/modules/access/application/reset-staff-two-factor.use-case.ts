import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import { OwnerProtectedError, StaffNotFoundError } from "../domain/access-errors";
import type { BackupCodeRepository } from "./ports/backup-code-repository.port";
import type { SessionRepository } from "./ports/session-repository.port";
import type { StaffRepository } from "./ports/staff-repository.port";

/** Disables two-step verification for a staff member, deletes their secret and backup codes, and revokes all sessions. */
export class ResetStaffTwoFactor {
  constructor(
    private readonly staff: StaffRepository,
    private readonly sessions: SessionRepository,
    private readonly backupCodes: BackupCodeRepository,
    private readonly audit: AuditLog,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, staffId: string): Promise<void> {
    requirePermission(actor, "people");

    const member = await this.staff.findById(staffId);
    if (!member) throw new StaffNotFoundError();

    const role = await this.staff.findRole(member.props.roleId);
    if (role?.key === "owner") throw new OwnerProtectedError();

    member.resetTwoFactor();
    await this.staff.save(member);
    await this.backupCodes.replaceForUser(member.id, []);
    await this.sessions.revokeAllForUser(member.id, this.clock.now());
    await this.audit.record({
      actorId: actor.id,
      action: "staff_two_factor_reset",
      entityType: "app_user",
      entityId: member.id,
    });
  }
}
