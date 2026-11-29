import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { PrismaClient } from "@/server/platform/database/prisma-client";
import { fixedWindow } from "./fixed-window";
import type { RateLimitResult, RateLimitRule, RateLimiter } from "./rate-limiter.port";

/**
 * Rate limits stored in PostgreSQL, so every serverless instance shares the same counts.
 * One atomic upsert per hit: parallel requests can't slip past the limit.
 */
export class PostgresRateLimiter implements RateLimiter {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly clock: ClockPort,
  ) {}

  async hit(key: string, rule: RateLimitRule): Promise<RateLimitResult> {
    const { windowStart, retryAfterSeconds } = fixedWindow(this.clock.now(), rule.windowSeconds);
    const [row] = await this.prisma.$queryRaw<{ count: number }[]>`
      INSERT INTO "rate_limit_hit" ("key", "window_start", "count") VALUES (${key}, ${windowStart}, 1)
      ON CONFLICT ("key", "window_start") DO UPDATE SET "count" = "rate_limit_hit"."count" + 1
      RETURNING "count"`;
    return { allowed: (row?.count ?? 1) <= rule.limit, retryAfterSeconds };
  }

  /** Used by the nightly clean-up job. */
  async cleanOldRateLimits(before: Date): Promise<number> {
    return this.removeWindowsBefore(before);
  }

  /** Used by the nightly clean-up job. */
  async removeWindowsBefore(cutoff: Date): Promise<number> {
    const { count } = await this.prisma.rateLimitHit.deleteMany({ where: { windowStart: { lt: cutoff } } });
    return count;
  }
}
