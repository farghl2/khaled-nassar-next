import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { RateLimiter } from "@/server/platform/rate-limit/rate-limiter.port";
import type { SessionRepository } from "./ports/session-repository.port";

const DAY_MS = 24 * 60 * 60_000;
const PARTIAL_SESSION_RETENTION_DAYS = 1;
const FULL_SESSION_RETENTION_DAYS = 180;
const RATE_LIMIT_RETENTION_DAYS = 1;

/**
 * Nightly job: deletes partial sessions older than 1 day, revoked/expired
 * full sessions older than 180 days, and old rate_limit_hit rows.
 */
export class CleanExpiredSessions {
  constructor(
    private readonly sessions: SessionRepository,
    private readonly rateLimiter: RateLimiter,
    private readonly clock: ClockPort,
  ) {}

  async execute(): Promise<{ deletedSessions: number; deletedRateLimits: number }> {
    const now = this.clock.now();
    const partialBefore = new Date(now.getTime() - PARTIAL_SESSION_RETENTION_DAYS * DAY_MS);
    const fullBefore = new Date(now.getTime() - FULL_SESSION_RETENTION_DAYS * DAY_MS);
    const rateLimitBefore = new Date(now.getTime() - RATE_LIMIT_RETENTION_DAYS * DAY_MS);

    const deletedSessions = await this.sessions.cleanExpiredSessions({ partialBefore, fullBefore });
    const deletedRateLimits = await this.rateLimiter.cleanOldRateLimits(rateLimitBefore);

    return { deletedSessions, deletedRateLimits };
  }
}
