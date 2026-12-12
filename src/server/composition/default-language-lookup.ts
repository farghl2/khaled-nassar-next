import "server-only";
import { GetDefaultLanguage, GetSiteIdentity } from "@/server/modules/site-settings/application/public.use-cases";
import { PrismaSettingsRepository } from "@/server/modules/site-settings/infrastructure/prisma-settings-repositories";
import { serverEnv } from "@/server/platform/config/server-env";
import { createPrismaClient, type PrismaClient } from "@/server/platform/database/prisma-client";
import { createRememberedValue } from "./remembered-value";

let prisma: PrismaClient | undefined;

/**
 * The site's default language for proxy.ts (§2.15): bare `/` with no saved choice. Its own small Prisma
 * client, like the redirect lookup; kept in memory for a minute, so a change in Identity shows within it.
 * A failed read answers Arabic: the bare domain must never fail.
 */
export const lookupDefaultLanguage = createRememberedValue<"ar" | "en">(
  async () => {
    prisma ??= createPrismaClient(serverEnv().DATABASE_URL);
    return new GetDefaultLanguage(new GetSiteIdentity(new PrismaSettingsRepository(prisma))).execute();
  },
  { ttlMs: 60_000, fallback: "ar" },
);
