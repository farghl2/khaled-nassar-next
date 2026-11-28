import "dotenv/config";
import { PgBoss } from "pg-boss";
import { serverEnv } from "@/server/platform/config/server-env";

/**
 * Background worker (ADR 008): a separate process that runs pg-boss jobs such as
 * audio transcoding with ffmpeg and media clean-up. Queues are registered here as
 * modules add them; for now it only connects, so deployment and shutdown can be tested.
 */
async function main(): Promise<void> {
  const boss = new PgBoss(serverEnv().DATABASE_URL);
  boss.on("error", (error) => console.error("[worker] pg-boss error", error));

  await boss.start();
  console.info("[worker] started");

  const shutdown = async (signal: string) => {
    console.info(`[worker] ${signal} received, finishing running jobs`);
    await boss.stop({ graceful: true });
    process.exit(0);
  };
  process.once("SIGTERM", () => void shutdown("SIGTERM"));
  process.once("SIGINT", () => void shutdown("SIGINT"));
}

main().catch((error: unknown) => {
  console.error("[worker] failed to start", error);
  process.exit(1);
});
