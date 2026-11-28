import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { SessionRepository } from "./ports/session-repository.port";
import type { TokenGenerator } from "./ports/token-generator.port";

/** Ends the session of this device. Signing out twice, or without a session, is fine. */
export class SignOut {
  constructor(
    private readonly sessions: SessionRepository,
    private readonly tokens: TokenGenerator,
    private readonly clock: ClockPort,
  ) {}

  async execute(token: string | null): Promise<void> {
    if (!token) return;
    const session = await this.sessions.findByTokenHash(this.tokens.hash(token));
    if (!session) return;
    session.revoke(this.clock.now());
    await this.sessions.save(session);
  }
}
