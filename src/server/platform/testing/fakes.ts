import type { AuditEntry, AuditLog } from "@/server/platform/audit/audit-log.port";
import type { IdGenerator } from "@/server/platform/ids/id-generator.port";
import { fixedWindow } from "@/server/platform/rate-limit/fixed-window";
import type { RateLimitResult, RateLimitRule, RateLimiter } from "@/server/platform/rate-limit/rate-limiter.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import type { EnqueueOptions, JobQueue } from "@/server/platform/job-queue/job-queue.port";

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

export interface RecordedJob {
  name: string;
  payload: Record<string, unknown>;
  options?: EnqueueOptions;
}

export class RecordingJobQueue implements JobQueue {
  jobs: RecordedJob[] = [];
  failWith: Error | null = null;

  async enqueue(name: string, payload: Record<string, unknown>, options?: EnqueueOptions): Promise<string | null> {
    if (this.failWith) throw this.failWith;
    this.jobs.push({ name, payload, options });
    return `job-${this.jobs.length}`;
  }
}

export class PassThroughTransactionRunner implements TransactionRunner {
  async run<T>(work: () => Promise<T>): Promise<T> {
    return work();
  }
}

export class RecordingPageRevalidator {
  tags: string[] = [];

  async revalidate(tags: readonly string[]): Promise<void> {
    this.tags.push(...tags);
  }
}
