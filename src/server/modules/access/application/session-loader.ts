import type { ClockPort } from "@/server/platform/clock/clock.port";
import { UnauthenticatedError } from "@/server/platform/errors/application-errors";
import type { ResolveActorOptions } from "@/server/platform/permissions/actor-resolver.port";
import { SignInNotFinishedError } from "../domain/access-errors";
import type { Session } from "../domain/session";
import type { StaffMember } from "../domain/staff-member";
import type { SessionRepository } from "./ports/session-repository.port";
import type { StaffRepository, StaffRole } from "./ports/staff-repository.port";
import type { TokenGenerator } from "./ports/token-generator.port";

export type LoadedSession = { session: Session; member: StaffMember; role: StaffRole; now: Date };

/**
 * Finds the active session for a cookie token and its staff member. Used by every use case that acts
 * for "whoever is signed in on this device". Ends the session if the member can no longer sign in.
 */
export class SessionLoader {
  constructor(
    private readonly staff: StaffRepository,
    private readonly sessions: SessionRepository,
    private readonly tokens: TokenGenerator,
    private readonly clock: ClockPort,
  ) {}

  async load(token: string | null, options: ResolveActorOptions = {}): Promise<LoadedSession> {
    if (!token) throw new UnauthenticatedError();
    const now = this.clock.now();

    const session = await this.sessions.findByTokenHash(this.tokens.hash(token));
    if (!session || !session.isActive(now)) throw new UnauthenticatedError();
    if (session.props.level === "partial" && !options.allowPartial) throw new SignInNotFinishedError();

    const member = await this.staff.findById(session.props.userId);
    const role = member ? await this.staff.findRole(member.props.roleId) : null;
    if (!member || !role || !member.isActive(now)) {
      session.revoke(now);
      await this.sessions.save(session);
      throw new UnauthenticatedError();
    }
    return { session, member, role, now };
  }
}
