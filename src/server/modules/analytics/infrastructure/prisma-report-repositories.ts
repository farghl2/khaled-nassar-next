import type { PrismaClient } from "@/server/platform/database/prisma-client";
import type { FollowerPlatform } from "@/shared/vocabulary/analytics";
import { daysBefore } from "../domain/kuwait-day";
import type { Period } from "../domain/report-request";
import type { AnalyticsLanguage } from "../application/ports/analytics-ports";
import type { AnalyticsContent, BriefFacts, CrawlerReports, FollowerCountRow, FollowerCounts, PublishedArticleFacts } from "../application/ports/report-ports";

const asDate = (day: string) => new Date(`${day}T00:00:00Z`);
const dayOf = (date: Date) => date.toISOString().slice(0, 10);
/** The instants a Kuwait period covers: from its first midnight to the midnight after its last day. */
const instants = (period: Period) => ({ gte: new Date(`${period.from}T00:00:00+03:00`), lt: new Date(`${daysBefore(period.to, -1)}T00:00:00+03:00`) });

type FollowerRecord = { id: string; platform: string; recordedOn: Date; followers: number; recordedBy: string | null };
const followerRow = (row: FollowerRecord): FollowerCountRow => ({ id: row.id, platform: row.platform as FollowerPlatform, recordedOn: dayOf(row.recordedOn), followers: row.followers, recordedBy: row.recordedBy });

/** follower_count (A-STATS-12): one row per platform and day. */
export class PrismaFollowerCounts implements FollowerCounts {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly newId: () => string,
  ) {}

  async upsert(platform: FollowerPlatform, recordedOn: string, followers: number, recordedBy: string): Promise<FollowerCountRow> {
    const row = await this.prisma.followerCount.upsert({
      where: { platform_recordedOn: { platform, recordedOn: asDate(recordedOn) } },
      create: { id: this.newId(), platform, recordedOn: asDate(recordedOn), followers, recordedBy },
      update: { followers, recordedBy },
    });
    return followerRow(row);
  }

  async find(id: string): Promise<FollowerCountRow | null> {
    const row = await this.prisma.followerCount.findUnique({ where: { id } });
    return row ? followerRow(row) : null;
  }

  async update(id: string, followers: number): Promise<FollowerCountRow> {
    return followerRow(await this.prisma.followerCount.update({ where: { id }, data: { followers } }));
  }

  async delete(id: string): Promise<void> {
    await this.prisma.followerCount.delete({ where: { id } });
  }

  async inPeriod(period: Period): Promise<FollowerCountRow[]> {
    const rows = await this.prisma.followerCount.findMany({ where: { recordedOn: { gte: asDate(period.from), lte: asDate(period.to) } }, orderBy: [{ recordedOn: "desc" }, { platform: "asc" }] });
    return rows.map(followerRow);
  }

  async latestOnOrBefore(day: string): Promise<FollowerCountRow[]> {
    const rows = await this.prisma.followerCount.findMany({ where: { recordedOn: { lte: asDate(day) } }, orderBy: { recordedOn: "desc" }, distinct: ["platform"] });
    return rows.map(followerRow);
  }

  async newestDay(): Promise<string | null> {
    const row = await this.prisma.followerCount.findFirst({ orderBy: { recordedOn: "desc" }, select: { recordedOn: true } });
    return row ? dayOf(row.recordedOn) : null;
  }
}

/** crawler_visit_daily reads for A-STATS-17. */
export class PrismaCrawlerReports implements CrawlerReports {
  constructor(private readonly prisma: PrismaClient) {}

  async perBotDay(period: Period) {
    const rows = await this.prisma.crawlerVisitDaily.groupBy({
      by: ["bot", "botGroup", "day", "verified", "refused"],
      where: { day: { gte: asDate(period.from), lte: asDate(period.to) } },
      _sum: { visits: true },
    });
    return rows.map((row) => ({ bot: row.bot, botGroup: row.botGroup as "answer" | "training" | "other", day: dayOf(row.day), verified: row.verified, refused: row.refused, visits: row._sum.visits ?? 0 }));
  }

  async topPaths(period: Period, limit: number) {
    const rows = await this.prisma.crawlerVisitDaily.groupBy({
      by: ["path"],
      where: { day: { gte: asDate(period.from), lte: asDate(period.to) }, refused: false },
      _sum: { visits: true },
      orderBy: { _sum: { visits: "desc" } },
      take: limit,
    });
    return rows.map((row) => ({ path: row.path, visits: row._sum.visits ?? 0 }));
  }

  async answerBotPaths(sinceDay: string): Promise<Set<string>> {
    const rows = await this.prisma.crawlerVisitDaily.findMany({ where: { day: { gte: asDate(sinceDay) }, botGroup: "answer", refused: false }, select: { path: true }, distinct: ["path"] });
    return new Set(rows.map((row) => row.path));
  }
}

const ARTICLE_SELECT = {
  language: true,
  title: true,
  firstPublishedAt: true,
  article: {
    select: {
      id: true,
      slug: true,
      type: true,
      section: { select: { slug: true, nameAr: true, nameEn: true } },
      storyFiles: { orderBy: { position: "asc" }, take: 1, select: { storyFile: { select: { slug: true, nameAr: true, nameEn: true } } } },
      breakingAlerts: { take: 1, select: { id: true } },
    },
  },
} as const;

type ArticleRecord = {
  language: AnalyticsLanguage;
  title: string;
  firstPublishedAt: Date | null;
  article: {
    id: string;
    slug: string | null;
    type: string | null;
    section: { slug: string; nameAr: string; nameEn: string } | null;
    storyFiles: { storyFile: { slug: string | null; nameAr: string | null; nameEn: string | null } }[];
    breakingAlerts: { id: string }[];
  };
};

function articleFacts(row: ArticleRecord): PublishedArticleFacts {
  const name = (ar: string | null, en: string | null) => (row.language === "ar" ? (ar ?? en) : (en ?? ar)) ?? "";
  const file = row.article.storyFiles[0]?.storyFile;
  return {
    articleId: row.article.id,
    language: row.language,
    title: row.title,
    slug: row.article.slug ?? "",
    type: row.article.type,
    section: row.article.section ? { slug: row.article.section.slug, name: name(row.article.section.nameAr, row.article.section.nameEn) } : null,
    storyFile: file?.slug ? { slug: file.slug, name: name(file.nameAr, file.nameEn) } : null,
    firstPublishedAt: (row.firstPublishedAt ?? new Date(0)).toISOString(),
    isBreaking: row.article.type === "breaking" || row.article.breakingAlerts.length > 0,
  };
}

/**
 * Read-only reporting queries over the content tables (articles, briefs, corrections, site search) for
 * spec 11's reports. They only read published facts; each module still owns its writes.
 */
export class PrismaAnalyticsContent implements AnalyticsContent {
  constructor(private readonly prisma: PrismaClient) {}

  async publishedIn(period: Period, language: AnalyticsLanguage | null): Promise<PublishedArticleFacts[]> {
    const rows = await this.prisma.articleTranslation.findMany({
      where: { status: "published", article: { archivedAt: null }, firstPublishedAt: instants(period), ...(language ? { language } : {}) },
      orderBy: { firstPublishedAt: "desc" },
      take: 5_000,
      select: ARTICLE_SELECT,
    });
    return (rows as ArticleRecord[]).map(articleFacts);
  }

  async byIds(articleIds: readonly string[]): Promise<PublishedArticleFacts[]> {
    if (articleIds.length === 0) return [];
    const rows = await this.prisma.articleTranslation.findMany({ where: { articleId: { in: [...articleIds] }, status: "published", firstPublishedAt: { not: null } }, select: ARTICLE_SELECT });
    return (rows as ArticleRecord[]).map(articleFacts);
  }

  async recentArticleIds(since: Date, limit: number) {
    const rows = await this.prisma.articleTranslation.findMany({
      where: { status: "published", firstPublishedAt: { gte: since } },
      orderBy: { firstPublishedAt: "desc" },
      take: limit,
      select: { articleId: true, language: true, firstPublishedAt: true },
    });
    return rows.map((row) => ({ articleId: row.articleId, language: row.language, firstPublishedAt: (row.firstPublishedAt ?? since).toISOString() }));
  }

  async briefsIn(period: Period, language: AnalyticsLanguage | null): Promise<BriefFacts[]> {
    const rows = await this.prisma.dailyBrief.findMany({
      where: { briefDate: { gte: asDate(period.from), lte: asDate(period.to) }, status: "published", ...(language ? { language } : {}) },
      orderBy: { briefDate: "desc" },
      select: { language: true, briefDate: true, publishedAt: true, items: { orderBy: { position: "asc" }, select: { position: true, whatHappened: true } } },
    });
    return rows.map((row) => ({ language: row.language, briefDate: dayOf(row.briefDate), publishedAt: row.publishedAt?.toISOString() ?? null, items: row.items.map((item) => ({ position: item.position, headline: item.whatHappened })) }));
  }

  async correctionsPerMonth(period: Period, language: AnalyticsLanguage | null) {
    const rows = await this.prisma.correction.findMany({ where: { correctedAt: instants(period), ...(language ? { translation: { language } } : {}) }, select: { correctedAt: true } });
    const months = new Map<string, number>();
    for (const row of rows) {
      const month = new Date(row.correctedAt.getTime() + 3 * 3_600_000).toISOString().slice(0, 7);
      months.set(month, (months.get(month) ?? 0) + 1);
    }
    return [...months].map(([month, count]) => ({ month, count })).sort((a, b) => a.month.localeCompare(b.month));
  }

  async searchTerms(period: Period, language: AnalyticsLanguage | null, limit: number) {
    const where = { searchedAt: instants(period), ...(language ? { language } : {}) };
    const [top, none] = await Promise.all([
      this.prisma.searchQuery.groupBy({ by: ["term"], where, _count: { _all: true }, orderBy: { _count: { term: "desc" } }, take: limit }),
      this.prisma.searchQuery.groupBy({ by: ["term"], where: { ...where, resultsCount: 0 }, _count: { _all: true }, orderBy: { _count: { term: "desc" } }, take: limit }),
    ]);
    return { top: top.map((row) => ({ term: row.term, searches: row._count._all })), noResults: none.map((row) => ({ term: row.term, searches: row._count._all })) };
  }
}
