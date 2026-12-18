import type { PrismaClient } from "@/server/platform/database/prisma-client";
import type { RevisionSnapshot } from "../domain/article-revision";
import { blockTexts } from "../domain/body-blocks";
import type { Language } from "../domain/working-copy";

/** A published article in one language, as site search indexes it (spec 09 "Needs from other specs", spec 03 item 1). */
export type ArticleForSearch = {
  sourceId: string;
  language: Language;
  title: string;
  /** The "What happened" points, or the subheadline when there are none. */
  summary: string;
  /** Plain text of the published revision: every block, captions and table cells; no URLs. */
  bodyText: string;
  sectionId: string | null;
  articleType: string | null;
  tagNames: string[];
  publishedAt: Date;
  path: string;
  imageMediaId: string | null;
  updatedAt: Date;
};

const later = (a: Date, b: Date) => (a > b ? a : b);

/**
 * The articles module's side of spec 09's search (the ArticlesForBrief pattern, spec 09 §2.12): read-only,
 * no change to the article use cases. An article is searchable in a language while that language is published
 * and the article isn't archived; long reads (spec 07) are articles too.
 */
export class ArticlesForSearch {
  constructor(private readonly prisma: PrismaClient) {}

  /** Articles whose row or any of their language rows changed after `since`, oldest change first. */
  async changedSince(since: Date, limit: number): Promise<{ sourceId: string; changedAt: Date }[]> {
    return this.prisma.$queryRaw<{ sourceId: string; changedAt: Date }[]>`
      SELECT a."id"::text AS "sourceId", greatest(a."updated_at", max(t."updated_at")) AS "changedAt"
      FROM "article" a LEFT JOIN "article_translation" t ON t."article_id" = a."id"
      GROUP BY a."id"
      HAVING greatest(a."updated_at", max(t."updated_at")) > ${since}
      ORDER BY 2, 1
      LIMIT ${limit}`;
  }

  async get(articleId: string, language: Language): Promise<ArticleForSearch | null> {
    const article = await this.prisma.article.findUnique({
      where: { id: articleId },
      include: {
        translations: { where: { language }, include: { publishedRevision: true } },
        tags: { include: { tag: true }, orderBy: { position: "asc" } },
      },
    });
    const translation = article?.translations[0];
    if (!article || article.archivedAt || !article.slug || !translation || translation.status !== "published" || !translation.publishedRevision) return null;
    const snapshot = translation.publishedRevision.snapshot as unknown as RevisionSnapshot;
    const points = snapshot.whatHappened.filter(Boolean);
    return {
      sourceId: article.id,
      language,
      title: snapshot.title,
      summary: points.length > 0 ? points.join(" · ") : (snapshot.subheadline ?? ""),
      bodyText: [snapshot.subheadline ?? "", ...blockTexts(snapshot.body)].filter(Boolean).join("\n"),
      sectionId: article.sectionId,
      articleType: article.type,
      tagNames: article.tags.filter(({ tag }) => !tag.deletedAt).map(({ tag }) => (language === "ar" ? tag.nameAr : tag.nameEn)),
      publishedAt: translation.firstPublishedAt ?? translation.updatedAt,
      path: `/${language}/articles/${article.slug}`,
      imageMediaId: article.featuredImageId,
      updatedAt: later(article.updatedAt, translation.updatedAt),
    };
  }

  /** Published articles in the language, in id order (for re-indexing and the nightly check). */
  async listPublic(language: Language, afterSourceId: string | null, limit: number): Promise<{ sourceId: string; updatedAt: Date }[]> {
    const rows = await this.prisma.article.findMany({
      where: {
        archivedAt: null,
        slug: { not: null },
        ...(afterSourceId ? { id: { gt: afterSourceId } } : {}),
        translations: { some: { language, status: "published", publishedRevisionId: { not: null } } },
      },
      orderBy: { id: "asc" },
      take: limit,
      select: { id: true, updatedAt: true, translations: { where: { language }, select: { updatedAt: true } } },
    });
    return rows.map((row) => ({ sourceId: row.id, updatedAt: row.translations[0] ? later(row.updatedAt, row.translations[0].updatedAt) : row.updatedAt }));
  }
}
