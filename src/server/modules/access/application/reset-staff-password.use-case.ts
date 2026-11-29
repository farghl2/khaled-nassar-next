import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import { requireOwner, type Actor } from "@/server/platform/permissions/actor";
import { StaffNotFoundError, WeakPasswordError } from "../domain/access-errors";
import { checkPassword } from "../domain/password-policy";
import type { PasswordHasher } from "./ports/password-hasher.port";
import type { SessionRepository } from "./ports/session-repository.port";
import type { StaffRepository } from "./ports/staff-repository.port";

/** Owner sets a temporary password for a staff member, forces a change on next sign-in, and revokes all sessions. */
export class ResetStaffPassword {
  constructor(
    private readonly staff: StaffRepository,
    private readonly sessions: SessionRepository,
    private readonly hasher: PasswordHasher,
    private readonly audit: AuditLog,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, staffId: string, password: string): Promise<void> {
    requireOwner(actor);

    const member = await this.staff.findById(staffId);
    if (!member) throw new StaffNotFoundError();

    const problems = checkPassword(password, member.props.email);
    if (problems.length > 0) throw new WeakPasswordError("password", problems);

    member.resetPassword(await this.hasher.hash(password));
    await this.staff.save(member);
    await this.sessions.revokeAllForUser(member.id, this.clock.now());
    await this.audit.record({
      actorId: actor.id,
      action: "staff_password_reset",
      entityType: "app_user",
      entityId: member.id,
    });
  }
}
