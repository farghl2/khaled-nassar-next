import type { PrismaClient } from "@/server/platform/database/prisma-client";
import { activePrismaClient } from "@/server/platform/database/prisma-transaction-runner";

const WORD = { ar: "تغطية حية", en: "Live" } as const;

/** "Used in" names for photos of live updates (spec 06 §8.4): "Live: {coverage title}", linking the console. */
export class PrismaLiveMediaLabels {
  constructor(private readonly prisma: PrismaClient) {}

  async labels(updateIds: readonly string[]): Promise<Map<string, { title: string; href: string }>> {
    if (updateIds.length === 0) return new Map();
    const rows = await activePrismaClient(this.prisma).liveUpdate.findMany({
      where: { id: { in: [...new Set(updateIds)] } },
      select: { id: true, liveCoverage: { select: { id: true, title: true, language: true } } },
    });
    return new Map(rows.map((row) => [row.id, { title: `${WORD[row.liveCoverage.language]}: ${row.liveCoverage.title}`, href: `/dashboard/live/${row.liveCoverage.id}` }] as const));
  }
}
