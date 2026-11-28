import type { ClockPort } from "@/server/platform/clock/clock.port";
import { UnauthenticatedError } from "@/server/platform/errors/application-errors";
import type { Actor } from "@/server/platform/permissions/actor";
import type { ResolveActorOptions } from "@/server/platform/permissions/actor-resolver.port";
import { SignInNotFinishedError } from "../domain/access-errors";
import type { SessionRepository } from "./ports/session-repository.port";
import type { StaffRepository } from "./ports/staff-repository.port";
import type { TokenGenerator } from "./ports/token-generator.port";

/**
 * Who is making this request (spec 01 §4). Reads the role's permissions on every call,
 * so a role change or suspension applies at once.
 */
export class GetCurrentActor {
  constructor(
    private readonly staff: StaffRepository,
    private readonly sessions: SessionRepository,
    private readonly tokens: TokenGenerator,
    private readonly clock: ClockPort,
  ) {}

  async execute(token: string | null, options: ResolveActorOptions = {}): Promise<{ actor: Actor; sessionId: string }> {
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

    if (session.touch(now)) await this.sessions.save(session);

    return {
      sessionId: session.id,
      actor: {
        id: member.id,
        name: member.props.name,
        email: member.props.email,
        roleKey: role.key,
        roleName: { ar: role.nameAr, en: role.nameEn },
        isOwner: role.key === "owner",
        permissions: new Set(role.permissions),
        dashboardLanguage: member.props.dashboardLanguage,
      },
    };
  }
}
