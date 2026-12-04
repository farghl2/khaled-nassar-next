import type { ArticleType } from "@/shared/vocabulary/article-types";
import type { Prisma } from "@/server/platform/database/generated/client";
import { Article, type ArticleLayout } from "../domain/article";
import { ArticleTranslation, type TranslationStatus } from "../domain/article-translation";
import type { BodyBlock } from "../domain/body-blocks";
import type { Language } from "../domain/working-copy";

/** The Prisma `include` that loads a whole article aggregate. */
export const ARTICLE_INCLUDE = {
  translations: { include: { sources: { orderBy: { position: "asc" } } }, orderBy: { createdAt: "asc" } },
  authors: { orderBy: { position: "asc" } },
  tags: { orderBy: { position: "asc" } },
  storyFiles: { orderBy: { position: "asc" } },
} as const satisfies Prisma.ArticleInclude;

export type ArticleRow = Prisma.ArticleGetPayload<{ include: typeof ARTICLE_INCLUDE }>;
type TranslationRow = ArticleRow["translations"][number];

function asStringList(value: Prisma.JsonValue): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

/** Bodies are validated by the domain before they are saved, so the stored JSON has the block shape. */
function asBody(value: Prisma.JsonValue): BodyBlock[] {
  return Array.isArray(value) ? (value as unknown as BodyBlock[]) : [];
}

function toTranslation(row: TranslationRow): ArticleTranslation {
  return new ArticleTranslation({
    id: row.id,
    language: row.language as Language,
    status: row.status as TranslationStatus,
    copy: {
      title: row.title,
      subheadline: row.subheadline,
      whatHappened: asStringList(row.whatHappened),
      body: asBody(row.body),
      sources: row.sources.map((source) => ({ description: source.description, url: source.url })),
      metaTitle: row.metaTitle,
      metaDescription: row.metaDescription,
    },
    cardLine: row.cardLine,
    workingVersion: row.workingVersion,
    hasUnpublishedChanges: row.hasUnpublishedChanges,
    publishedRevisionId: row.publishedRevisionId,
    scheduledRevisionId: row.scheduledRevisionId,
    scheduledAt: row.scheduledAt,
    firstPublishedAt: row.firstPublishedAt,
    visibleUpdatedAt: row.visibleUpdatedAt,
    unpublishedAt: row.unpublishedAt,
    submittedBy: row.submittedBy,
    reviewedBy: row.reviewedBy,
    rejectionReason: row.rejectionReason,
    originalChangedAt: row.originalChangedAt,
    lock:
      row.lockToken && row.lockUserId && row.lockedUntil
        ? { userId: row.lockUserId, userName: row.lockUserName ?? "", token: row.lockToken, until: row.lockedUntil }
        : null,
    refreshFailedAt: row.refreshFailedAt,
    wordCount: row.wordCount,
    readingMinutes: row.readingMinutes,
    createdBy: row.createdBy,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}

export function toArticle(row: ArticleRow): Article {
  return new Article(
    {
      id: row.id,
      slug: row.slug,
      originalLanguage: row.originalLanguage as Language,
      type: row.type as ArticleType | null,
      sectionId: row.sectionId,
      tagIds: row.tags.map((tag) => tag.tagId),
      storyFileIds: row.storyFiles.map((link) => link.storyFileId),
      featuredImageId: row.featuredImageId,
      layout: row.layout as ArticleLayout,
      isSponsored: row.isSponsored,
      sponsorName: row.sponsorName,
      adsDisabled: row.adsDisabled,
      authorIds: row.authors.map((author) => author.userId),
      createdBy: row.createdById,
      archivedAt: row.archivedAt,
      clientRequestId: row.clientRequestId,
      rowVersion: row.rowVersion,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    },
    row.translations.map(toTranslation),
  );
}

export function translationData(article: Article, translation: ArticleTranslation): Prisma.ArticleTranslationUncheckedCreateInput {
  const p = translation.props;
  return {
    id: p.id,
    articleId: article.id,
    language: p.language,
    status: p.status,
    title: p.copy.title,
    subheadline: p.copy.subheadline,
    whatHappened: p.copy.whatHappened,
    body: p.copy.body as unknown as Prisma.InputJsonValue,
    metaTitle: p.copy.metaTitle,
    metaDescription: p.copy.metaDescription,
    cardLine: p.cardLine,
    readingMinutes: p.readingMinutes,
    wordCount: p.wordCount,
    workingVersion: p.workingVersion,
    hasUnpublishedChanges: p.hasUnpublishedChanges,
    publishedRevisionId: p.publishedRevisionId,
    scheduledRevisionId: p.scheduledRevisionId,
    scheduledAt: p.scheduledAt,
    firstPublishedAt: p.firstPublishedAt,
    visibleUpdatedAt: p.visibleUpdatedAt,
    unpublishedAt: p.unpublishedAt,
    submittedBy: p.submittedBy,
    reviewedBy: p.reviewedBy,
    rejectionReason: p.rejectionReason,
    originalChangedAt: p.originalChangedAt,
    lockUserId: p.lock?.userId ?? null,
    lockUserName: p.lock?.userName ?? null,
    lockToken: p.lock?.token ?? null,
    lockedUntil: p.lock?.until ?? null,
    refreshFailedAt: p.refreshFailedAt,
    createdBy: p.createdBy,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}
