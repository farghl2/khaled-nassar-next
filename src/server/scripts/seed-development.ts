import "dotenv/config";
import { createPrismaClient } from "@/server/platform/database/prisma-client";
import { serverEnv } from "@/server/platform/config/server-env";
import { UuidV7Generator } from "@/server/platform/ids/uuid-v7-generator";
import { SystemClock } from "@/server/platform/clock/system-clock";
import { assertLocalDatabase } from "@/server/platform/testing/local-database-guard";
import { seedDevelopmentTaxonomy } from "@/server/modules/taxonomy/infrastructure/development-seed";
import { PrismaSectionRepository } from "@/server/modules/taxonomy/infrastructure/prisma-section-repository";
import { PrismaTagRepository } from "@/server/modules/taxonomy/infrastructure/prisma-tag-repository";

/** `pnpm db:seed`: sample data for development and e2e tests. Local databases only; safe to run again. */
async function main(): Promise<void> {
  const url = serverEnv().DATABASE_URL;
  assertLocalDatabase(url);
  const prisma = createPrismaClient(url);
  const ids = new UuidV7Generator();
  const now = new SystemClock().now();
  try {
    const added = await seedDevelopmentTaxonomy(new PrismaSectionRepository(prisma), new PrismaTagRepository(prisma), ids, now);
    console.info(`[seed] sections and tags: ${added} added`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error("[seed] failed", error);
  process.exit(1);
});
