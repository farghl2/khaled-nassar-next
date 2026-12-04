import "server-only";
import { FindRedirect } from "@/server/modules/redirects";
import { PrismaRedirectRepository } from "@/server/modules/redirects/infrastructure/prisma-redirect-repository";
import { serverEnv } from "@/server/platform/config/server-env";
import { createPrismaClient, type PrismaClient } from "@/server/platform/database/prisma-client";
import { createRedirectLookup } from "./redirect-lookup-cache";

export { isRedirectCandidate } from "./redirect-lookup-cache";

let prisma: PrismaClient | undefined;

/** The lookup proxy.ts uses: its own small Prisma client, without the rest of the composition root. */
export const lookupRedirect = createRedirectLookup(
  (input) => {
    prisma ??= createPrismaClient(serverEnv().DATABASE_URL);
    return new FindRedirect(new PrismaRedirectRepository(prisma)).execute(input);
  },
  { ttlMs: 60_000, maxEntries: 2_000 },
);
