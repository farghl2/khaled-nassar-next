import type { PrismaClient } from "@/server/platform/database/prisma-client";
import { activePrismaClient } from "@/server/platform/database/prisma-transaction-runner";
import type { LiveCoverageLookup, LiveCoverageSummary } from "../application/ports/live-ports";

/**
 * Reads `live_coverage` for the breaking banner (spec 06 §2.6). The live coverage pages and their
 * repository come with phase 2; until then the table is empty and a banner points to an article.
 */
export class PrismaLiveCoverageLookup implements LiveCoverageLookup {
  constructor(private readonly prisma: PrismaClient) {}

  async byIds(ids: readonly string[]): Promise<LiveCoverageSummary[]> {
    if (ids.length === 0) return [];
    const rows = await activePrismaClient(this.prisma).liveCoverage.findMany({
      where: { id: { in: [...ids] } },
      select: { id: true, slug: true, title: true, language: true, status: true },
    });
    return rows;
  }
}
