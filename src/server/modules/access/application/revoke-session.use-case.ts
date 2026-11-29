import { NotFoundError } from "@/server/platform/errors/application-errors";
import type { SessionRepository } from "./ports/session-repository.port";
import type { SessionLoader } from "./session-loader";

/** Revokes one of the signed-in staff member's active sessions (spec 01 §4). */
export class RevokeSession {
  constructor(
    private readonly loader: SessionLoader,
    private readonly sessions: SessionRepository,
  ) {}

  async execute(input: { token: string | null; sessionId: string }): Promise<void> {
    const { member, now } = await this.loader.load(input.token);
    const target = await this.sessions.findById(input.sessionId);
    if (!target || target.props.userId !== member.id || !target.isActive(now)) {
      throw new NotFoundError("NOT_FOUND", "Session not found");
    }
    target.revoke(now);
    await this.sessions.save(target);
  }
}
