import type { ArticleType } from "@/shared/vocabulary/article-types";
import type { Article } from "./article";
import type { ArticleRevision, Correction, RevisionSnapshot } from "./article-revision";
import type { ArticleTranslation, EditLock, TranslationStatus } from "./article-translation";
import type { ChecklistQuestion } from "./publish-rules";
import type { Language } from "./working-copy";

/** Counts the taxonomy module asks for (spec 04 §2.12). */
export type ArticleCounts = { total: number; published: { ar: number; en: number } };

export type DashboardListFilter = {
  q?: string;
  status?: TranslationStatus | "archived";
  language?: Language;
  sectionId?: string;
  storyFileId?: string;
  type?: ArticleType;
  missingTranslation?: boolean;
  waitingForReview?: boolean;
  from?: Date;
  to?: Date;
  /** Writers with only editOwn see their own articles. */
  onlyAuthorId?: string;
  page: number;
  pageSize: number;
};

export type PublishedListFilter = {
  language: Language;
  sectionId?: string;
  tagId?: string;
  storyFileId?: string;
  types?: readonly ArticleType[];
  /** Only these articles (spec 06's ArticlesForBrief cards). */
  ids?: readonly string[];
  /** Headline contains this text, any case (spec 06's brief article search). */
  q?: string;
  page: number;
  pageSize: number;
};

/**
 * What story files need to know about an article (spec 05 §2.12): per language its status, whether
 * readers see it, its first-publish date and its headline (the published one when published).
 */
export type ArticleFacts = {
  articleId: string;
  slug: string | null;
  /** The article type (news, analysis…), for cards that list linked articles; null on a draft without one. */
  type: string | null;
  archived: boolean;
  translations: { language: Language; status: TranslationStatus; published: boolean; title: string | null; firstPublishedAt: Date | null }[];
};

/** One published language version with the text readers see (its published revision). */
export type PublishedRow = { article: Article; translation: ArticleTranslation; snapshot: RevisionSnapshot };

/** Repository of the article aggregate (ADR 012): intention-revealing methods only. */
export interface ArticleRepository {
  findById(id: string): Promise<Article | null>;
  findBySlug(slug: string): Promise<Article | null>;
  findByClientRequestId(clientRequestId: string): Promise<Article | null>;
  findByTranslationId(translationId: string): Promise<Article | null>;
  /**
   * Saves the article, its translations (with sources), tags and authors. Refuses with ArticleChanged
   * when another request saved it after it was loaded; on success the article's row version moves on.
   */
  save(article: Article): Promise<void>;
  /** The edit lock alone, so renewing it never overwrites (or conflicts with) other changes. */
  saveLock(translationId: string, lock: EditLock | null): Promise<void>;
  slugExists(slug: string, excludeArticleId?: string): Promise<boolean>;
  listForDashboard(filter: DashboardListFilter): Promise<{ items: Article[]; total: number; waitingForReview: number }>;
  /** Scheduled translations due at `now`, locked for this transaction (FOR UPDATE SKIP LOCKED). */
  findDueScheduled(now: Date, limit: number): Promise<{ articleId: string; language: Language }[]>;
  /** Published, not archived, newest first then article id (spec 03 §4 ListPublishedArticles). */
  listPublished(filter: PublishedListFilter): Promise<{ items: PublishedRow[]; total: number }>;

  /* Taxonomy usage (spec 04 §2.12). Write methods run inside the caller's transaction. */
  sectionUsage(sectionIds?: readonly string[]): Promise<Map<string, ArticleCounts>>;
  tagUsage(tagIds: readonly string[]): Promise<Map<string, ArticleCounts>>;
  lastPublishedAt(kind: "section" | "tag", language: Language): Promise<Map<string, Date>>;
  moveTagLinks(fromTagId: string, toTagId: string): Promise<string[]>;
  removeTagLinks(tagId: string): Promise<string[]>;
  moveSectionArticles(fromSectionId: string, toSectionId: string): Promise<string[]>;
  /** Facts about articles for story files; unknown ids are left out. */
  factsFor(articleIds: readonly string[]): Promise<ArticleFacts[]>;
  /** The articles linked to each story file. */
  storyFileLinks(storyFileIds: readonly string[]): Promise<Map<string, string[]>>;
  /** Removes every link to a story file and returns the articles that had one. */
  removeStoryFileLinks(storyFileId: string): Promise<string[]>;
}

export interface RevisionRepository {
  /** Assigns the next version number for the translation. */
  add(revision: Omit<ArticleRevision, "version">): Promise<ArticleRevision>;
  findById(id: string): Promise<ArticleRevision | null>;
  listForTranslation(translationId: string): Promise<ArticleRevision[]>;
}

export interface CorrectionRepository {
  add(correction: Correction): Promise<void>;
  findById(id: string): Promise<Correction | null>;
  updateDescription(id: string, description: string): Promise<void>;
  listForTranslation(translationId: string): Promise<Correction[]>;
  /** Corrections of articles published in the language, newest first: the corrections log (spec 08 §2.18). */
  listPublished(input: { language: Language; page: number; pageSize: number }): Promise<{ items: PublishedCorrectionRow[]; total: number }>;
}

/** A corrections log entry with the article's published title and slug. */
export type PublishedCorrectionRow = { id: string; description: string; correctedAt: Date; articleTitle: string; articleSlug: string };

export interface ChecklistQuestionRepository {
  list(): Promise<ChecklistQuestion[]>;
  /** Saves the given questions; questions not in the list become inactive (never deleted). */
  replace(questions: readonly ChecklistQuestion[]): Promise<void>;
}

/** A 24-hour secret preview link (A-ART-04). Only the token's hash is stored. */
export type PreviewLink = { id: string; translationId: string; tokenHash: string; expiresAt: Date; createdBy: string; createdAt: Date };

export interface PreviewLinkRepository {
  add(link: PreviewLink): Promise<void>;
  findByTokenHash(tokenHash: string): Promise<PreviewLink | null>;
  listActive(translationId: string, now: Date): Promise<PreviewLink[]>;
  delete(id: string, translationId: string): Promise<boolean>;
  deleteExpiredBefore(cutoff: Date): Promise<number>;
}
