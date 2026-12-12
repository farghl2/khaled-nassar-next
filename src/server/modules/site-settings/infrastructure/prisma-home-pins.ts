import type { PrismaClient } from "@/server/platform/database/prisma-client";

export type HomePinRow = { language: "ar" | "en"; articleId: string; pinnedUntil: Date | null };

/** `home_pin` rows, one per language at most (ERD Area 4). Writing pins comes with spec 06. */
export class PrismaHomePins {
  constructor(private readonly prisma: PrismaClient) {}

  async current(): Promise<HomePinRow[]> {
    const rows = await this.prisma.homePin.findMany({ orderBy: { language: "asc" } });
    return rows.map((row) => ({ language: row.language, articleId: row.articleId, pinnedUntil: row.pinnedUntil }));
  }
}
