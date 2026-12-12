import "server-only";
import { GetSiteIndexing } from "@/server/modules/site-settings";
import { PrismaSettingsRepository } from "@/server/modules/site-settings/infrastructure/prisma-settings-repositories";
import { serverEnv } from "@/server/platform/config/server-env";
import { createPrismaClient, type PrismaClient } from "@/server/platform/database/prisma-client";
import { createRememberedValue } from "./remembered-value";

let prisma: PrismaClient | undefined;

const deploymentIndexable = () => {
  const env = serverEnv();
  return (env.VERCEL_ENV === undefined || env.VERCEL_ENV === "production") && env.SITE_INDEXING !== "off";
};

/**
 * May public pages be indexed (spec 08 §3.7, F-J32)? proxy.ts adds `X-Robots-Tag: noindex` when not, so
 * no page's own robots tag can undo "hide from search". Kept in memory for 15 s, shorter than the
 * default language: the page's own robots tag changes at once, this header soon after. A failed read
 * keeps production indexable: a database blip must not de-index the site.
 */
export const lookupSiteIndexing = createRememberedValue<boolean>(
  async () => {
    if (!deploymentIndexable()) return false;
    prisma ??= createPrismaClient(serverEnv().DATABASE_URL);
    return new GetSiteIndexing(new PrismaSettingsRepository(prisma), { indexable: true }).execute();
  },
  { ttlMs: 15_000, fallback: true },
);
