import type { PrismaClient } from "@/server/platform/database/prisma-client";
import type { SearchLanguage } from "../domain/search-document";
import type { SearchQueryLog } from "../application/ports/search-ports";

/** search_query (ERD Area 10): the normalised term, language, result count, to the minute. */
export class PrismaSearchQueryLog implements SearchQueryLog {
  constructor(private readonly prisma: PrismaClient) {}

  async record(entry: { id: string; term: string; language: SearchLanguage; resultsCount: number; searchedAt: Date }): Promise<void> {
    await this.prisma.searchQuery.create({ data: entry });
  }

  async deleteBefore(cutoff: Date): Promise<number> {
    const { count } = await this.prisma.searchQuery.deleteMany({ where: { searchedAt: { lt: cutoff } } });
    return count;
  }
}
