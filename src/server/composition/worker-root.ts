import { CleanExpiredSessions } from "@/server/modules/access/application/clean-expired-sessions.use-case";
import { ExpireStaffAccess } from "@/server/modules/access/application/expire-staff-access.use-case";
import { PrismaSessionRepository } from "@/server/modules/access/infrastructure/prisma-session-repository";
import { PrismaStaffRepository } from "@/server/modules/access/infrastructure/prisma-staff-repository";
import { PrismaAuditLog } from "@/server/platform/audit/prisma-audit-log";
import { SystemClock } from "@/server/platform/clock/system-clock";
import { createPrismaClient } from "@/server/platform/database/prisma-client";
import { UuidV7Generator } from "@/server/platform/ids/uuid-v7-generator";
import { PostgresRateLimiter } from "@/server/platform/rate-limit/postgres-rate-limiter";

/**
 * Builds use cases for the standalone pg-boss worker process (ADR 008).
 * Kept separate from composition-root.ts so it does not pull in Next.js "server-only".
 */
export function createWorkerUseCases(databaseUrl: string) {
  const prisma = createPrismaClient(databaseUrl);
  const clock = new SystemClock();
  const ids = new UuidV7Generator();
  const staff = new PrismaStaffRepository(prisma);
  const sessions = new PrismaSessionRepository(prisma);
  const audit = new PrismaAuditLog(prisma, ids);
  const rateLimiter = new PostgresRateLimiter(prisma, clock);

  return {
    expireStaffAccess: new ExpireStaffAccess(staff, sessions, audit, clock),
    cleanExpiredSessions: new CleanExpiredSessions(sessions, rateLimiter, clock),
    disconnect: () => prisma.$disconnect(),
  };
}
