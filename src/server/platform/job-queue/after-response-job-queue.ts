import { randomUUID } from "node:crypto";
import { outsideTransaction } from "@/server/platform/database/prisma-transaction-runner";
import type { EnqueueOptions, JobQueue } from "./job-queue.port";

export type JobHandler = (payload: Record<string, unknown>, info: { isFinalAttempt: boolean }) => Promise<void>;
export type Scheduler = (work: () => Promise<void>) => void;
export type Sleep = (ms: number) => Promise<void>;

const FIRST_RETRY_DELAY_MS = 1_000;

/**
 * Runs jobs in the same serverless function, right after the response is sent (Next.js `after()`),
 * for hosting without a long-running worker (Vercel Hobby, ADR 008 amendment). Retries are quick
 * (1 s, 2 s, 4 s) so everything fits inside the function's time limit. Pick PgBossJobQueue
 * (JOB_RUNNER=pg-boss) when a worker runs, e.g. on the VPS.
 */
export class AfterResponseJobQueue implements JobQueue {
  constructor(
    private readonly handlers: Readonly<Record<string, JobHandler>>,
    private readonly schedule: Scheduler,
    private readonly sleep: Sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  ) {}

  async enqueue(name: string, payload: Record<string, unknown>, options: EnqueueOptions = {}): Promise<string> {
    const handler = this.handlers[name];
    if (!handler) throw new Error(`No handler for job "${name}"`);

    const id = `after-response:${randomUUID()}`;
    const attempts = (options.retryLimit ?? 0) + 1;
    this.schedule(() => this.run(name, handler, payload, attempts));
    return id;
  }

  private async run(name: string, handler: JobHandler, payload: Record<string, unknown>, attempts: number): Promise<void> {
    for (let attempt = 1; attempt <= attempts; attempt++) {
      try {
        // Next.js runs after() callbacks in the caller's context, which can include the transaction that
        // queued the job (CompleteUpload enqueues inside one). That transaction has ended by now.
        await outsideTransaction(() => handler(payload, { isFinalAttempt: attempt === attempts }));
        return;
      } catch (error) {
        if (attempt === attempts) {
          console.error(`[jobs] ${name} failed after ${attempts} tries`, error);
          return;
        }
        await this.sleep(FIRST_RETRY_DELAY_MS * 2 ** (attempt - 1));
      }
    }
  }
}
