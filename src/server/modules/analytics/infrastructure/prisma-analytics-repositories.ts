import type { Prisma } from "@/server/platform/database/generated/client";
import type { PrismaClient } from "@/server/platform/database/prisma-client";
import type { AnalyticsLanguage, ArticleViewCounter, CachedEntry, CrawlerVisit, CrawlerVisits, ReportCache } from "../application/ports/analytics-ports";

/** A Kuwait day (YYYY-MM-DD) as the value Prisma writes to a `date` column. */
const asDate = (day: string) => new Date(`${day}T00:00:00Z`);

/** article_view_daily (T-DATA-01): one atomic `+1` per view, safe under parallel calls. */
export class PrismaArticleViewCounter implements ArticleViewCounter {
  constructor(private readonly prisma: PrismaClient) {}

  async add(articleId: string, language: AnalyticsLanguage, day: string): Promise<void> {
    await this.prisma.$executeRaw`
      INSERT INTO "article_view_daily" ("article_id", "language", "day", "views")
      VALUES (${articleId}::uuid, CAST(${language} AS "language"), ${day}::date, 1)
      ON CONFLICT ("article_id", "language", "day") DO UPDATE SET "views" = "article_view_daily"."views" + 1`;
  }

  async totals(articleIds: readonly string[], fromDay: string, toDay: string): Promise<Map<string, number>> {
    const rows = await this.prisma.articleViewDaily.groupBy({
      by: ["articleId"],
      where: { articleId: { in: [...articleIds] }, day: { gte: asDate(fromDay), lte: asDate(toDay) } },
      _sum: { views: true },
    });
    return new Map(rows.map((row) => [row.articleId, row._sum.views ?? 0]));
  }

  async top(language: AnalyticsLanguage, fromDay: string, toDay: string, limit: number): Promise<{ articleId: string; views: number }[]> {
    const rows = await this.prisma.$queryRaw<{ article_id: string; views: bigint }[]>`
      SELECT "article_id", SUM("views") AS "views" FROM "article_view_daily"
      WHERE "language" = CAST(${language} AS "language") AND "day" BETWEEN ${fromDay}::date AND ${toDay}::date
      GROUP BY "article_id" ORDER BY "views" DESC, "article_id" LIMIT ${limit}`;
    return rows.map((row) => ({ articleId: row.article_id, views: Number(row.views) }));
  }

  async total(language: AnalyticsLanguage | null, fromDay: string, toDay: string): Promise<number> {
    const result = await this.prisma.articleViewDaily.aggregate({
      where: { ...(language ? { language } : {}), day: { gte: asDate(fromDay), lte: asDate(toDay) } },
      _sum: { views: true },
    });
    return result._sum.views ?? 0;
  }

  async perLanguage(articleId: string, fromDay: string, toDay: string): Promise<{ language: AnalyticsLanguage; views: number }[]> {
    const rows = await this.prisma.articleViewDaily.groupBy({ by: ["language"], where: { articleId, day: { gte: asDate(fromDay), lte: asDate(toDay) } }, _sum: { views: true } });
    return rows.map((row) => ({ language: row.language, views: row._sum.views ?? 0 }));
  }
}

/** crawler_visit_daily (A-STATS-17): one atomic `+1` per visit. */
export class PrismaCrawlerVisits implements CrawlerVisits {
  constructor(private readonly prisma: PrismaClient) {}

  async add(visit: CrawlerVisit): Promise<void> {
    await this.prisma.$executeRaw`
      INSERT INTO "crawler_visit_daily" ("bot", "day", "path", "verified", "refused", "bot_group", "visits")
      VALUES (${visit.bot}, ${visit.day}::date, ${visit.path}, ${visit.verified}, ${visit.refused}, ${visit.botGroup}, 1)
      ON CONFLICT ("bot", "day", "path", "verified", "refused") DO UPDATE SET "visits" = "crawler_visit_daily"."visits" + 1`;
  }

  async deleteBefore(day: string): Promise<number> {
    const { count } = await this.prisma.crawlerVisitDaily.deleteMany({ where: { day: { lt: asDate(day) } } });
    return count;
  }
}

/** report_cache (T-GA-03). */
export class PrismaReportCache implements ReportCache {
  constructor(private readonly prisma: PrismaClient) {}

  async get(key: string): Promise<CachedEntry | null> {
    const row = await this.prisma.reportCache.findUnique({ where: { cacheKey: key } });
    return row ? { payload: row.payload, fetchedAt: row.fetchedAt } : null;
  }

  async put(key: string, report: string, payload: unknown, fetchedAt: Date): Promise<void> {
    const value = payload as Prisma.InputJsonValue;
    await this.prisma.reportCache.upsert({ where: { cacheKey: key }, create: { cacheKey: key, report, payload: value, fetchedAt }, update: { report, payload: value, fetchedAt } });
  }

  async deleteOlderThan(cutoff: Date, keep: readonly string[]): Promise<number> {
    const { count } = await this.prisma.reportCache.deleteMany({ where: { fetchedAt: { lt: cutoff }, report: { notIn: [...keep] } } });
    return count;
  }
}
