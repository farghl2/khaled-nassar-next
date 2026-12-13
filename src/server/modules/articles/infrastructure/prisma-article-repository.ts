import { randomUUID } from "node:crypto";
import { Prisma } from "@/server/platform/database/generated/client";
import type { PrismaClient } from "@/server/platform/database/prisma-client";
import { activePrismaClient } from "@/server/platform/database/prisma-transaction-runner";
import type { Article } from "../domain/article";
import { ArticleChangedError } from "../domain/article-errors";
import type { EditLock, TranslationStatus } from "../domain/article-translation";
import type { ArticleCounts, ArticleFacts, ArticleRepository, DashboardListFilter, PublishedListFilter, PublishedRow } from "../domain/article-repository";
import type { RevisionSnapshot } from "../domain/article-revision";
import type { Language } from "../domain/working-copy";
import { ARTICLE_INCLUDE, toArticle, translationData } from "./article-mapper";

type CountRow = { id: string; total: number; ar: number; en: number };

function countsMap(rows: readonly CountRow[]): Map<string, ArticleCounts> {
  return new Map(rows.map((row) => [row.id, { total: row.total, published: { ar: row.ar, en: row.en } }]));
}

/** The article aggregate in PostgreSQL (spec 03 §6). Joins the caller's transaction when there is one. */
export class PrismaArticleRepository implements ArticleRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private get db() {
    return activePrismaClient(this.prisma);
  }

  async findById(id: string): Promise<Article | null> {
    const row = await this.db.article.findUnique({ where: { id }, include: ARTICLE_INCLUDE });
    return row ? toArticle(row) : null;
  }

  async findBySlug(slug: string): Promise<Article | null> {
    const row = await this.db.article.findUnique({ where: { slug }, include: ARTICLE_INCLUDE });
    return row ? toArticle(row) : null;
  }

  async findByClientRequestId(clientRequestId: string): Promise<Article | null> {
    const row = await this.db.article.findUnique({ where: { clientRequestId }, include: ARTICLE_INCLUDE });
    return row ? toArticle(row) : null;
  }

  async findByTranslationId(translationId: string): Promise<Article | null> {
    const row = await this.db.article.findFirst({ where: { translations: { some: { id: translationId } } }, include: ARTICLE_INCLUDE });
    return row ? toArticle(row) : null;
  }

  async slugExists(slug: string, excludeArticleId?: string): Promise<boolean> {
    const count = await this.db.article.count({ where: { slug, ...(excludeArticleId ? { id: { not: excludeArticleId } } : {}) } });
    return count > 0;
  }

  async save(article: Article): Promise<void> {
    const p = article.props;
    const data = {
      slug: p.slug,
      originalLanguage: p.originalLanguage,
      type: p.type,
      sectionId: p.sectionId,
      featuredImageId: p.featuredImageId,
      layout: p.layout,
      isSponsored: p.isSponsored,
      sponsorName: p.sponsorName,
      adsDisabled: p.adsDisabled,
      archivedAt: p.archivedAt,
      clientRequestId: p.clientRequestId,
      updatedAt: p.updatedAt,
    };
    const { count } = await this.db.article.updateMany({ where: { id: p.id, rowVersion: p.rowVersion }, data: { ...data, rowVersion: { increment: 1 } } });
    if (count === 0) {
      if (await this.db.article.count({ where: { id: p.id } })) throw new ArticleChangedError();
      await this.db.article.create({ data: { id: p.id, createdById: p.createdBy, createdAt: p.createdAt, ...data, rowVersion: 1 } });
    }
    p.rowVersion += 1;

    for (const translation of article.translations) {
      const row = translationData(article, translation);
      await this.db.articleTranslation.upsert({ where: { id: row.id }, create: row, update: row });
      await this.db.articleSource.deleteMany({ where: { articleTranslationId: row.id } });
      if (translation.props.copy.sources.length > 0) {
        await this.db.articleSource.createMany({
          data: translation.props.copy.sources.map((source, index) => ({
            id: randomUUID(),
            articleTranslationId: row.id,
            position: index + 1,
            description: source.description,
            url: source.url,
          })),
        });
      }
    }

    await this.db.articleTag.deleteMany({ where: { articleId: p.id, tagId: { notIn: p.tagIds } } });
    for (const [index, tagId] of p.tagIds.entries()) {
      await this.db.articleTag.upsert({
        where: { articleId_tagId: { articleId: p.id, tagId } },
        create: { articleId: p.id, tagId, position: index + 1 },
        update: { position: index + 1 },
      });
    }
    // Positions are unique per article, so the links are rewritten whole (at most 3 rows).
    const currentFiles = await this.db.articleStoryFile.findMany({ where: { articleId: p.id }, orderBy: { position: "asc" }, select: { storyFileId: true } });
    if (currentFiles.map((link) => link.storyFileId).join() !== p.storyFileIds.join()) {
      await this.db.articleStoryFile.deleteMany({ where: { articleId: p.id } });
      if (p.storyFileIds.length > 0) {
        await this.db.articleStoryFile.createMany({ data: p.storyFileIds.map((storyFileId, index) => ({ articleId: p.id, storyFileId, position: index + 1 })) });
      }
    }
    await this.db.articleAuthor.deleteMany({ where: { articleId: p.id, userId: { notIn: p.authorIds } } });
    for (const [index, userId] of p.authorIds.entries()) {
      await this.db.articleAuthor.upsert({
        where: { articleId_userId: { articleId: p.id, userId } },
        create: { articleId: p.id, userId, position: index + 1 },
        update: { position: index + 1 },
      });
    }
  }

  async saveLock(translationId: string, lock: EditLock | null): Promise<void> {
    await this.db.articleTranslation.update({
      where: { id: translationId },
      data: { lockUserId: lock?.userId ?? null, lockUserName: lock?.userName ?? null, lockToken: lock?.token ?? null, lockedUntil: lock?.until ?? null },
    });
  }

  async listForDashboard(filter: DashboardListFilter): Promise<{ items: Article[]; total: number; waitingForReview: number }> {
    const and: Prisma.ArticleWhereInput[] = [];
    if (filter.status === "archived") and.push({ archivedAt: { not: null } });
    else {
      and.push({ archivedAt: null });
      if (filter.status) and.push({ translations: { some: { status: filter.status } } });
    }
    if (filter.language) and.push({ translations: { some: { language: filter.language } } });
    if (filter.sectionId) and.push({ sectionId: filter.sectionId });
    if (filter.storyFileId) and.push({ storyFiles: { some: { storyFileId: filter.storyFileId } } });
    if (filter.type) and.push({ type: filter.type });
    if (filter.missingTranslation) {
      and.push({ OR: [{ translations: { none: { language: "ar" } } }, { translations: { none: { language: "en" } } }] });
    }
    if (filter.waitingForReview) and.push({ translations: { some: { status: "ready_for_review" } } });
    if (filter.q?.trim()) and.push({ translations: { some: { title: { contains: filter.q.trim(), mode: "insensitive" } } } });
    if (filter.from) and.push({ updatedAt: { gte: filter.from } });
    if (filter.to) and.push({ updatedAt: { lte: filter.to } });
    const own: Prisma.ArticleWhereInput[] = filter.onlyAuthorId
      ? [{ OR: [{ createdById: filter.onlyAuthorId }, { authors: { some: { userId: filter.onlyAuthorId } } }] }]
      : [];
    const where: Prisma.ArticleWhereInput = { AND: [...and, ...own] };

    const [rows, total, waitingForReview] = await Promise.all([
      this.db.article.findMany({
        where,
        include: ARTICLE_INCLUDE,
        orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
        skip: (filter.page - 1) * filter.pageSize,
        take: filter.pageSize,
      }),
      this.db.article.count({ where }),
      this.db.article.count({ where: { AND: [{ archivedAt: null }, { translations: { some: { status: "ready_for_review" } } }, ...own] } }),
    ]);
    return { items: rows.map(toArticle), total, waitingForReview };
  }

  async findDueScheduled(now: Date, limit: number): Promise<{ articleId: string; language: Language }[]> {
    const rows = await this.db.$queryRaw<{ article_id: string; language: Language }[]>`
      SELECT "article_id", "language"::text AS "language" FROM "article_translation"
      WHERE "status" = 'scheduled' AND "scheduled_at" <= ${now}
      ORDER BY "scheduled_at" LIMIT ${limit}
      FOR UPDATE SKIP LOCKED`;
    return rows.map((row) => ({ articleId: row.article_id, language: row.language }));
  }

  async listPublished(filter: PublishedListFilter): Promise<{ items: PublishedRow[]; total: number }> {
    const where: Prisma.ArticleTranslationWhereInput = {
      language: filter.language,
      status: "published",
      ...(filter.q ? { title: { contains: filter.q, mode: "insensitive" } } : {}),
      article: {
        ...(filter.ids ? { id: { in: [...filter.ids] } } : {}),
        archivedAt: null,
        ...(filter.sectionId ? { sectionId: filter.sectionId } : {}),
        ...(filter.tagId ? { tags: { some: { tagId: filter.tagId } } } : {}),
        ...(filter.storyFileId ? { storyFiles: { some: { storyFileId: filter.storyFileId } } } : {}),
        ...(filter.types ? { type: { in: [...filter.types] } } : {}),
      },
    };
    const [rows, total] = await Promise.all([
      this.db.articleTranslation.findMany({
        where,
        include: { article: { include: ARTICLE_INCLUDE }, publishedRevision: { select: { snapshot: true } } },
        orderBy: [{ firstPublishedAt: "desc" }, { articleId: "desc" }],
        skip: (filter.page - 1) * filter.pageSize,
        take: filter.pageSize,
      }),
      this.db.articleTranslation.count({ where }),
    ]);
    const items = rows.flatMap((row): PublishedRow[] => {
      if (!row.publishedRevision) return [];
      const article = toArticle(row.article);
      // Snapshots are written only by the revision repository, from the domain type.
      return [{ article, translation: article.translation(filter.language), snapshot: row.publishedRevision.snapshot as unknown as RevisionSnapshot }];
    });
    return { items, total };
  }

  async sectionUsage(sectionIds?: readonly string[]): Promise<Map<string, ArticleCounts>> {
    if (sectionIds && sectionIds.length === 0) return new Map();
    const only = sectionIds ? Prisma.sql`AND a."section_id" IN (${Prisma.join(sectionIds.map((id) => Prisma.sql`${id}::uuid`))})` : Prisma.empty;
    const rows = await this.db.$queryRaw<CountRow[]>`
      SELECT a."section_id"::text AS id, count(DISTINCT a."id")::int AS total,
        count(t."id") FILTER (WHERE t."language" = 'ar' AND t."status" = 'published' AND a."archived_at" IS NULL)::int AS ar,
        count(t."id") FILTER (WHERE t."language" = 'en' AND t."status" = 'published' AND a."archived_at" IS NULL)::int AS en
      FROM "article" a LEFT JOIN "article_translation" t ON t."article_id" = a."id"
      WHERE a."section_id" IS NOT NULL ${only}
      GROUP BY a."section_id"`;
    return countsMap(rows);
  }

  async tagUsage(tagIds: readonly string[]): Promise<Map<string, ArticleCounts>> {
    if (tagIds.length === 0) return new Map();
    const rows = await this.db.$queryRaw<CountRow[]>`
      SELECT l."tag_id"::text AS id, count(DISTINCT a."id")::int AS total,
        count(t."id") FILTER (WHERE t."language" = 'ar' AND t."status" = 'published' AND a."archived_at" IS NULL)::int AS ar,
        count(t."id") FILTER (WHERE t."language" = 'en' AND t."status" = 'published' AND a."archived_at" IS NULL)::int AS en
      FROM "article_tag" l JOIN "article" a ON a."id" = l."article_id"
      LEFT JOIN "article_translation" t ON t."article_id" = a."id"
      WHERE l."tag_id" IN (${Prisma.join(tagIds.map((id) => Prisma.sql`${id}::uuid`))})
      GROUP BY l."tag_id"`;
    return countsMap(rows);
  }

  async lastPublishedAt(kind: "section" | "tag", language: Language): Promise<Map<string, Date>> {
    const rows =
      kind === "section"
        ? await this.db.$queryRaw<{ id: string; at: Date }[]>`
            SELECT a."section_id"::text AS id, max(coalesce(t."visible_updated_at", t."first_published_at")) AS at
            FROM "article" a JOIN "article_translation" t ON t."article_id" = a."id"
            WHERE a."section_id" IS NOT NULL AND a."archived_at" IS NULL AND t."status" = 'published' AND t."language"::text = ${language}
            GROUP BY a."section_id"`
        : await this.db.$queryRaw<{ id: string; at: Date }[]>`
            SELECT l."tag_id"::text AS id, max(coalesce(t."visible_updated_at", t."first_published_at")) AS at
            FROM "article_tag" l JOIN "article" a ON a."id" = l."article_id"
            JOIN "article_translation" t ON t."article_id" = a."id"
            WHERE a."archived_at" IS NULL AND t."status" = 'published' AND t."language"::text = ${language}
            GROUP BY l."tag_id"`;
    return new Map(rows.map((row) => [row.id, row.at]));
  }

  async moveTagLinks(fromTagId: string, toTagId: string): Promise<string[]> {
    const links = await this.db.articleTag.findMany({ where: { tagId: fromTagId }, select: { articleId: true, position: true } });
    for (const link of links) {
      await this.db.articleTag.upsert({
        where: { articleId_tagId: { articleId: link.articleId, tagId: toTagId } },
        create: { articleId: link.articleId, tagId: toTagId, position: link.position },
        update: {},
      });
    }
    await this.db.articleTag.deleteMany({ where: { tagId: fromTagId } });
    return links.map((link) => link.articleId);
  }

  async factsFor(articleIds: readonly string[]): Promise<ArticleFacts[]> {
    if (articleIds.length === 0) return [];
    const rows = await this.db.article.findMany({
      where: { id: { in: [...articleIds] } },
      select: {
        id: true,
        slug: true,
        type: true,
        archivedAt: true,
        translations: {
          select: { language: true, status: true, title: true, firstPublishedAt: true, publishedRevision: { select: { snapshot: true } } },
        },
      },
    });
    return rows.map((row) => ({
      articleId: row.id,
      slug: row.slug,
      type: row.type,
      archived: row.archivedAt !== null,
      translations: row.translations.map((t) => {
        const published = t.status === "published" && row.archivedAt === null;
        // Snapshots are written only by the revision repository, from the domain type.
        const publishedTitle = (t.publishedRevision?.snapshot as unknown as RevisionSnapshot | undefined)?.title;
        return {
          language: t.language as Language,
          status: t.status as TranslationStatus,
          published,
          title: (published ? publishedTitle : null) ?? t.title,
          firstPublishedAt: t.firstPublishedAt,
        };
      }),
    }));
  }

  async storyFileLinks(storyFileIds: readonly string[]): Promise<Map<string, string[]>> {
    const links = await this.db.articleStoryFile.findMany({ where: { storyFileId: { in: [...storyFileIds] } }, select: { articleId: true, storyFileId: true } });
    const result = new Map<string, string[]>(storyFileIds.map((id) => [id, []]));
    for (const link of links) result.get(link.storyFileId)?.push(link.articleId);
    return result;
  }

  async removeStoryFileLinks(storyFileId: string): Promise<string[]> {
    const links = await this.db.articleStoryFile.findMany({ where: { storyFileId }, select: { articleId: true, position: true } });
    await this.db.articleStoryFile.deleteMany({ where: { storyFileId } });
    // Keep each article's positions 1…n.
    for (const { articleId } of links) {
      const rest = await this.db.articleStoryFile.findMany({ where: { articleId }, orderBy: { position: "asc" } });
      for (const [index, link] of rest.entries()) {
        if (link.position !== index + 1) await this.db.articleStoryFile.update({ where: { articleId_storyFileId: { articleId, storyFileId: link.storyFileId } }, data: { position: index + 1 } });
      }
    }
    return links.map((link) => link.articleId);
  }

  async removeTagLinks(tagId: string): Promise<string[]> {
    const links = await this.db.articleTag.findMany({ where: { tagId }, select: { articleId: true } });
    await this.db.articleTag.deleteMany({ where: { tagId } });
    return links.map((link) => link.articleId);
  }

  async moveSectionArticles(fromSectionId: string, toSectionId: string): Promise<string[]> {
    const rows = await this.db.article.findMany({ where: { sectionId: fromSectionId }, select: { id: true } });
    await this.db.article.updateMany({ where: { sectionId: fromSectionId }, data: { sectionId: toSectionId } });
    return rows.map((row) => row.id);
  }
}
