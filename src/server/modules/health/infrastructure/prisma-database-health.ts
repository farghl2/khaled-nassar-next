import type { PrismaClient } from "@/server/platform/database/prisma-client";
import type { DatabaseHealthPort } from "../application/ports/database-health.port";

/** Pings PostgreSQL with SELECT 1, giving up after `timeoutMs`. */
export class PrismaDatabaseHealth implements DatabaseHealthPort {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly timeoutMs = 2_000,
  ) {}

  async isReachable(): Promise<boolean> {
    const ping = this.prisma.$queryRaw`SELECT 1`.then(() => true);
    const timeout = new Promise<boolean>((resolve) => setTimeout(() => resolve(false), this.timeoutMs));
    try {
      return await Promise.race([ping, timeout]);
    } catch {
      return false;
    }
  }
}
