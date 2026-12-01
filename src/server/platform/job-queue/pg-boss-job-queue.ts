import { PgBoss } from "pg-boss";
import type { EnqueueOptions, JobQueue } from "./job-queue.port";

/** pg-boss implementation of JobQueue, lazily started on first enqueue. */
export class PgBossJobQueue implements JobQueue {
  private boss: PgBoss | undefined;
  private startPromise: Promise<void> | undefined;
  private readonly ensuredQueues = new Map<string, Promise<void>>();

  constructor(private readonly connectionString: string) {}

  private async ensureStarted(): Promise<PgBoss> {
    if (!this.boss) {
      this.boss = new PgBoss(this.connectionString);
      this.startPromise = this.boss.start().then(() => undefined);
    }
    await this.startPromise;
    return this.boss;
  }

  /** pg-boss needs a queue before sending; create it with the job's retry settings (never without them). */
  private async ensureQueue(boss: PgBoss, name: string, options?: EnqueueOptions): Promise<void> {
    let pending = this.ensuredQueues.get(name);
    if (!pending) {
      const { retryLimit, retryDelay, retryBackoff } = options ?? {};
      pending = boss.createQueue(name, { retryLimit, retryDelay, retryBackoff }).catch((error: unknown) => {
        this.ensuredQueues.delete(name);
        throw error;
      });
      this.ensuredQueues.set(name, pending);
    }
    await pending;
  }

  async enqueue(name: string, payload: Record<string, unknown>, options?: EnqueueOptions): Promise<string | null> {
    const boss = await this.ensureStarted();
    await this.ensureQueue(boss, name, options);
    return boss.send(name, payload, options);
  }
}
