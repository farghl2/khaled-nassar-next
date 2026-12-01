import "dotenv/config";
import { PgBoss } from "pg-boss";
import { afterAll, describe, expect, it } from "vitest";
import { PgBossJobQueue } from "../pg-boss-job-queue";

/** Needs PostgreSQL. The web app may create a queue before the worker ever runs; it must keep the retry settings. */
describe("PgBossJobQueue (PostgreSQL)", () => {
  const url = process.env.DATABASE_URL ?? "";
  const inspector = new PgBoss(url);
  afterAll(() => inspector.stop({ graceful: false }));

  it("creates a missing queue with the job's retry settings", async () => {
    const name = `test-queue-${Date.now()}`;
    await new PgBossJobQueue(url).enqueue(name, { mediaId: "m1" }, { retryLimit: 3, retryDelay: 30, retryBackoff: true });

    await inspector.start();
    const queue = await inspector.getQueue(name);
    expect(queue).toMatchObject({ retryLimit: 3, retryDelay: 30, retryBackoff: true });
    await inspector.deleteQueue(name);
  });
});
