import "server-only";
import { createPrismaClient, type PrismaClient } from "@/server/platform/database/prisma-client";
import { serverEnv } from "@/server/platform/config/server-env";
import { SystemClock } from "@/server/platform/clock/system-clock";
import { CheckHealth } from "@/server/modules/health/application/check-health.use-case";
import { PrismaDatabaseHealth } from "@/server/modules/health/infrastructure/prisma-database-health";

/**
 * Builds use cases with their real adapters (manual dependency injection, ADR 012).
 * Everything is created lazily on first use, so importing a route never needs the database.
 */
let prisma: PrismaClient | undefined;

function database(): PrismaClient {
  prisma ??= createPrismaClient(serverEnv().DATABASE_URL);
  return prisma;
}

const clock = new SystemClock();

export const useCases = {
  checkHealth: (): CheckHealth => new CheckHealth(new PrismaDatabaseHealth(database()), clock, serverEnv().APP_VERSION),
};
