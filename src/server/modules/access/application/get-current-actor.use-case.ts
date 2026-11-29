import type { Actor } from "@/server/platform/permissions/actor";
import type { ResolveActorOptions } from "@/server/platform/permissions/actor-resolver.port";
import type { SessionRepository } from "./ports/session-repository.port";
import type { SessionLoader } from "./session-loader";

/**
 * Who is making this request (spec 01 §4). Reads the role's permissions on every call,
 * so a role change or suspension applies at once.
 */
export class GetCurrentActor {
  constructor(
    private readonly loader: SessionLoader,
    private readonly sessions: SessionRepository,
  ) {}

  async execute(token: string | null, options: ResolveActorOptions = {}): Promise<{ actor: Actor; sessionId: string }> {
    const { session, member, role, now } = await this.loader.load(token, options);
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
