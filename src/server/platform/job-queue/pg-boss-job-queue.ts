import { PgBoss } from "pg-boss";
import type { EnqueueOptions, JobQueue } from "./job-queue.port";

/** pg-boss implementation of JobQueue, lazily started on first enqueue. */
export class PgBossJobQueue implements JobQueue {
  private boss: PgBoss | undefined;
  private startPromise: Promise<void> | undefined;

  constructor(private readonly connectionString: string) {}

  private async ensureStarted(): Promise<PgBoss> {
    if (!this.boss) {
      this.boss = new PgBoss(this.connectionString);
      this.startPromise = this.boss.start().then(() => undefined);
    }
    await this.startPromise;
    return this.boss;
  }

  async enqueue(name: string, payload: Record<string, unknown>, options?: EnqueueOptions): Promise<string | null> {
    const boss = await this.ensureStarted();
    return boss.send(name, payload, options);
  }
}
