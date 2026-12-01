import { AfterResponseJobQueue, type JobHandler } from "../after-response-job-queue";

/** Collects scheduled work so the test decides when "after the response" happens. */
function manualScheduler() {
  const pending: (() => Promise<void>)[] = [];
  return {
    schedule: (work: () => Promise<void>) => void pending.push(work),
    runAll: async () => {
      while (pending.length) await pending.shift()!();
    },
    pending,
  };
}

const noWait = async () => {};

describe("AfterResponseJobQueue (jobs on Vercel, without a worker)", () => {
  it("runs the job only after the response, with its payload", async () => {
    const handler = vi.fn<JobHandler>(async () => {});
    const scheduler = manualScheduler();
    const queue = new AfterResponseJobQueue({ "process-media": handler }, scheduler.schedule, noWait);

    const id = await queue.enqueue("process-media", { mediaId: "m1" });

    expect(id).toMatch(/^after-response:/);
    expect(handler).not.toHaveBeenCalled();
    await scheduler.runAll();
    // With no retries, the only try is also the last one.
    expect(handler).toHaveBeenCalledWith({ mediaId: "m1" }, { isFinalAttempt: true });
  });

  it("tries again after a failure, telling the handler when it is the last try", async () => {
    const handler = vi.fn<JobHandler>().mockRejectedValueOnce(new Error("R2 hiccup")).mockRejectedValueOnce(new Error("again")).mockResolvedValue();
    const scheduler = manualScheduler();
    const queue = new AfterResponseJobQueue({ "process-media": handler }, scheduler.schedule, noWait);

    await queue.enqueue("process-media", { mediaId: "m1" }, { retryLimit: 2 });
    await scheduler.runAll();

    expect(handler.mock.calls.map(([, info]) => info.isFinalAttempt)).toEqual([false, false, true]);
  });

  it("gives up after the last try without crashing the request", async () => {
    const handler = vi.fn<JobHandler>().mockRejectedValue(new Error("still failing"));
    const scheduler = manualScheduler();
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const queue = new AfterResponseJobQueue({ "process-media": handler }, scheduler.schedule, noWait);

    await queue.enqueue("process-media", { mediaId: "m1" }, { retryLimit: 1 });
    await expect(scheduler.runAll()).resolves.toBeUndefined();

    expect(handler).toHaveBeenCalledTimes(2);
    expect(errors).toHaveBeenCalled();
    errors.mockRestore();
  });

  it("waits a little longer before each new try, keeping well inside a 60-second function", async () => {
    const waits: number[] = [];
    const handler = vi.fn<JobHandler>().mockRejectedValue(new Error("down"));
    const scheduler = manualScheduler();
    vi.spyOn(console, "error").mockImplementation(() => {});
    const queue = new AfterResponseJobQueue({ "process-media": handler }, scheduler.schedule, async (ms) => void waits.push(ms));

    await queue.enqueue("process-media", { mediaId: "m1" }, { retryLimit: 3, retryDelay: 30 });
    await scheduler.runAll();

    expect(waits).toEqual([1_000, 2_000, 4_000]);
  });

  it("refuses a job nobody handles, so a typo fails loudly at once", async () => {
    const queue = new AfterResponseJobQueue({}, manualScheduler().schedule, noWait);
    await expect(queue.enqueue("proccess-media", {})).rejects.toThrow(/No handler/);
  });
});

describe("AfterResponseJobQueue inside a database transaction", () => {
  it("runs the job outside the transaction that queued it, even though Next.js keeps the caller's context", async () => {
    const { AsyncLocalStorage } = await import("node:async_hooks");
    const { PrismaTransactionRunner, activePrismaClient } = await import("@/server/platform/database/prisma-transaction-runner");
    const base = { name: "base client" } as never;
    const closedTransaction = { name: "closed transaction" };
    const runner = new PrismaTransactionRunner({ $transaction: async (work: (tx: unknown) => Promise<unknown>) => work(closedTransaction) } as never);

    const seen: unknown[] = [];
    const pending: (() => Promise<void>)[] = [];
    // Next.js after() runs the callback in the context it was called from: AsyncLocalStorage.bind does the same.
    const likeNextAfter = (work: () => Promise<void>) => void pending.push(AsyncLocalStorage.bind(work));
    const queue = new AfterResponseJobQueue({ job: async () => void seen.push(activePrismaClient(base)) }, likeNextAfter, noWait);

    await runner.run(() => queue.enqueue("job", {}));
    await pending.shift()!();

    expect(seen).toEqual([base]);
  });
});
