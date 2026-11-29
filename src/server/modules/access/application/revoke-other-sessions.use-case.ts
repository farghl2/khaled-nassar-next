import type { SessionRepository } from "./ports/session-repository.port";
import type { SessionLoader } from "./session-loader";

/** Revokes every active session of the signed-in staff member except the current device (spec 01 §4). */
export class RevokeOtherSessions {
  constructor(
    private readonly loader: SessionLoader,
    private readonly sessions: SessionRepository,
  ) {}

  async execute(token: string | null): Promise<void> {
    const { session, member, now } = await this.loader.load(token);
    await this.sessions.revokeAllForUser(member.id, now, session.id);
  }
}
