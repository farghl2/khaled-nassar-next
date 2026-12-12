import "dotenv/config";
import { createPrismaClient } from "@/server/platform/database/prisma-client";
import { serverEnv } from "@/server/platform/config/server-env";
import { UuidV7Generator } from "@/server/platform/ids/uuid-v7-generator";
import { SyncPermissionCatalog } from "@/server/modules/access/application/sync-permission-catalog.use-case";
import { PrismaAccessCatalog } from "@/server/modules/access/infrastructure/prisma-access-catalog";
import { SystemClock } from "@/server/platform/clock/system-clock";
import { SeedBuiltInPages } from "@/server/modules/site-settings/application/seed-built-in-pages.use-case";
import { PrismaPageRepository } from "@/server/modules/site-settings/infrastructure/prisma-page-repositories";

/**
 * Runs after migrations on every deploy (`pnpm db:deploy`): syncs permissions, seeds roles once, and adds
 * the built-in static pages that don't exist yet as drafts (spec 08 §6).
 */
async function main(): Promise<void> {
  const prisma = createPrismaClient(serverEnv().DATABASE_URL);
  try {
    const { rolesCreated } = await new SyncPermissionCatalog(new PrismaAccessCatalog(prisma, new UuidV7Generator())).execute();
    console.info(`[access] permission catalog synced${rolesCreated.length ? `; roles created: ${rolesCreated.join(", ")}` : ""}`);
    const pagesAdded = await new SeedBuiltInPages(new PrismaPageRepository(prisma), new UuidV7Generator(), new SystemClock()).execute();
    console.info(`[pages] built-in pages${pagesAdded.length ? ` added as drafts: ${pagesAdded.join(", ")}` : " already there"}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error("[access] catalog sync failed", error);
  process.exit(1);
});
