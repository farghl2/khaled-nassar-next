import "dotenv/config";
import { PgBoss } from "pg-boss";
import { createWorkerUseCases } from "@/server/composition/worker-root";
import { serverEnv } from "@/server/platform/config/server-env";
import { PROCESS_MEDIA_JOB, PROCESS_MEDIA_JOB_OPTIONS } from "@/server/modules/media";

const KUWAIT_TIMEZONE = "Asia/Kuwait";

/**
 * Background worker (ADR 008): a separate process that runs pg-boss jobs such as
 * nightly access expiry, session clean-up, and media processing.
 */
async function main(): Promise<void> {
  const env = serverEnv();
  const jobs = createWorkerUseCases(env.DATABASE_URL);

  const boss = new PgBoss(env.DATABASE_URL);
  boss.on("error", (error) => console.error("[worker] pg-boss error", error));

  await boss.start();

  await boss.createQueue("expire-staff-access");
  await boss.createQueue("clean-expired-sessions");
  await boss.createQueue("clean-abandoned-uploads");
  await boss.createQueue(PROCESS_MEDIA_JOB, PROCESS_MEDIA_JOB_OPTIONS);
  // createQueue never changes an existing queue, so make sure older queues get today's settings too.
  await boss.updateQueue(PROCESS_MEDIA_JOB, PROCESS_MEDIA_JOB_OPTIONS);

  await boss.schedule("expire-staff-access", "5 0 * * *", null, { tz: KUWAIT_TIMEZONE, retryLimit: 2 });
  await boss.schedule("clean-expired-sessions", "30 3 * * *", null, { tz: KUWAIT_TIMEZONE, retryLimit: 2 });
  await boss.schedule("clean-abandoned-uploads", "0 3 * * *", null, { tz: KUWAIT_TIMEZONE, retryLimit: 2 });

  await boss.work("expire-staff-access", async () => {
    const result = await jobs.expireStaffAccess.execute();
    console.info("[worker] expire-staff-access finished", result);
  });

  await boss.work("clean-expired-sessions", async () => {
    const result = await jobs.cleanExpiredSessions.execute();
    console.info("[worker] clean-expired-sessions finished", result);
  });

  await boss.work("clean-abandoned-uploads", async () => {
    const result = await jobs.cleanAbandonedUploads.execute();
    console.info("[worker] clean-abandoned-uploads finished", result);
  });

  await boss.work<{ mediaId: string }>(PROCESS_MEDIA_JOB, async (batch) => {
    for (const job of batch) {
      const isFinalAttempt = job.retryCount >= PROCESS_MEDIA_JOB_OPTIONS.retryLimit;
      await jobs.processMedia.execute({ mediaId: job.data.mediaId, isFinalAttempt });
      console.info("[worker] process-media finished", { jobId: job.id, mediaId: job.data.mediaId });
    }
  });

  console.info("[worker] started");

  const shutdown = async (signal: string) => {
    console.info(`[worker] ${signal} received, finishing running jobs`);
    await boss.stop({ graceful: true });
    await jobs.disconnect();
    process.exit(0);
  };
  process.once("SIGTERM", () => void shutdown("SIGTERM"));
  process.once("SIGINT", () => void shutdown("SIGINT"));
}

main().catch((error: unknown) => {
  console.error("[worker] failed to start", error);
  process.exit(1);
});
