import type { AuditEntry, AuditLog } from "@/server/platform/audit/audit-log.port";
import type { IdGenerator } from "@/server/platform/ids/id-generator.port";
import { fixedWindow } from "@/server/platform/rate-limit/fixed-window";
import type { RateLimitResult, RateLimitRule, RateLimiter } from "@/server/platform/rate-limit/rate-limiter.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";

/** Fakes of platform ports, shared by every module's unit tests. Never used in production code. */
export class RecordingAuditLog implements AuditLog {
  entries: AuditEntry[] = [];

  async record(entry: AuditEntry): Promise<void> {
    this.entries.push(entry);
  }

  actions(): string[] {
    return this.entries.map((entry) => entry.action);
  }
}

export class SequentialIds implements IdGenerator {
  private next = 1;

  newId(): string {
    return `00000000-0000-7000-8000-${String(this.next++).padStart(12, "0")}`;
  }
}

export class InMemoryRateLimiter implements RateLimiter {
  private counts = new Map<string, { windowStart: Date; count: number }>();

  constructor(private readonly clock: ClockPort) {}

  async hit(key: string, rule: RateLimitRule): Promise<RateLimitResult> {
    const { windowStart, retryAfterSeconds } = fixedWindow(this.clock.now(), rule.windowSeconds);
    const bucket = `${key}@${windowStart.toISOString()}`;
    const count = (this.counts.get(bucket)?.count ?? 0) + 1;
    this.counts.set(bucket, { windowStart, count });
    return { allowed: count <= rule.limit, retryAfterSeconds };
  }

  async cleanOldRateLimits(before: Date): Promise<number> {
    let deleted = 0;
    for (const [bucket, entry] of this.counts.entries()) {
      if (entry.windowStart < before) {
        this.counts.delete(bucket);
        deleted += 1;
      }
    }
    return deleted;
  }
}

/** A clock tests can move forward. */
export class MovableClock implements ClockPort {
  constructor(private current: Date) {}

  now(): Date {
    return new Date(this.current);
  }

  advance(ms: number): void {
    this.current = new Date(this.current.getTime() + ms);
  }
}
