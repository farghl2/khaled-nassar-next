import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { SessionRepository } from "./ports/session-repository.port";
import type { StaffRepository } from "./ports/staff-repository.port";

/**
 * Nightly job: marks active staff whose accessEndsAt has passed as expired,
 * revokes all their sessions, and writes system audit entries.
 */
export class ExpireStaffAccess {
  constructor(
    private readonly staff: StaffRepository,
    private readonly sessions: SessionRepository,
    private readonly audit: AuditLog,
    private readonly clock: ClockPort,
  ) {}

  async execute(): Promise<{ expiredCount: number }> {
    const now = this.clock.now();
    const expiredIds = await this.staff.expireAccessBefore(now);

    for (const userId of expiredIds) {
      await this.sessions.revokeAllForUser(userId, now);
      await this.audit.record({
        actorId: null,
        action: "staff_access_expired",
        entityType: "app_user",
        entityId: userId,
      });
    }

    return { expiredCount: expiredIds.length };
  }
}
