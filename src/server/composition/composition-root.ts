import "server-only";
import { createPrismaClient, type PrismaClient } from "@/server/platform/database/prisma-client";
import { serverEnv } from "@/server/platform/config/server-env";
import { SystemClock } from "@/server/platform/clock/system-clock";
import { UuidV7Generator } from "@/server/platform/ids/uuid-v7-generator";
import { PrismaAuditLog } from "@/server/platform/audit/prisma-audit-log";
import { PostgresRateLimiter } from "@/server/platform/rate-limit/postgres-rate-limiter";
import type { ActorResolver } from "@/server/platform/permissions/actor-resolver.port";
import { CheckHealth } from "@/server/modules/health/application/check-health.use-case";
import { PrismaDatabaseHealth } from "@/server/modules/health/infrastructure/prisma-database-health";
import { GetCurrentActor } from "@/server/modules/access/application/get-current-actor.use-case";
import { SignIn } from "@/server/modules/access/application/sign-in.use-case";
import { SignOut } from "@/server/modules/access/application/sign-out.use-case";
import { Argon2PasswordHasher } from "@/server/modules/access/infrastructure/argon2-password-hasher";
import { NodeTokenGenerator } from "@/server/modules/access/infrastructure/node-token-generator";
import { PrismaSessionRepository } from "@/server/modules/access/infrastructure/prisma-session-repository";
import { PrismaStaffRepository } from "@/server/modules/access/infrastructure/prisma-staff-repository";
import { CookieActorResolver } from "@/server/modules/access";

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
const ids = new UuidV7Generator();
const tokens = new NodeTokenGenerator();
const hasher = new Argon2PasswordHasher();

const staff = () => new PrismaStaffRepository(database());
const sessions = () => new PrismaSessionRepository(database());

export const useCases = {
  checkHealth: (): CheckHealth => new CheckHealth(new PrismaDatabaseHealth(database()), clock, serverEnv().APP_VERSION),
  signIn: (): SignIn =>
    new SignIn(staff(), sessions(), hasher, tokens, new PostgresRateLimiter(database(), clock), new PrismaAuditLog(database(), ids), ids, clock),
  signOut: (): SignOut => new SignOut(sessions(), tokens, clock),
  getCurrentActor: (): GetCurrentActor => new GetCurrentActor(staff(), sessions(), tokens, clock),
};

/** Every module's routes use this to find the signed-in staff member. */
export const actorResolver = (): ActorResolver => new CookieActorResolver(useCases.getCurrentActor);
