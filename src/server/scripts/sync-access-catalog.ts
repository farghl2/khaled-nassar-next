import "dotenv/config";
import { createPrismaClient } from "@/server/platform/database/prisma-client";
import { serverEnv } from "@/server/platform/config/server-env";
import { UuidV7Generator } from "@/server/platform/ids/uuid-v7-generator";
import { SyncPermissionCatalog } from "@/server/modules/access/application/sync-permission-catalog.use-case";
import { PrismaAccessCatalog } from "@/server/modules/access/infrastructure/prisma-access-catalog";

/** Runs after migrations on every deploy (`pnpm db:deploy`): syncs permissions and seeds roles once. */
async function main(): Promise<void> {
  const prisma = createPrismaClient(serverEnv().DATABASE_URL);
  try {
    const { rolesCreated } = await new SyncPermissionCatalog(new PrismaAccessCatalog(prisma, new UuidV7Generator())).execute();
    console.info(`[access] permission catalog synced${rolesCreated.length ? `; roles created: ${rolesCreated.join(", ")}` : ""}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error("[access] catalog sync failed", error);
  process.exit(1);
});
