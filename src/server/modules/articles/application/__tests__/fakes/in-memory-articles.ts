import { Article } from "../../../domain/article";
import { ArticleTranslation, type EditLock } from "../../../domain/article-translation";
import { ArticleChangedError } from "../../../domain/article-errors";
import type {
  ArticleCounts,
  ArticleRepository,
  ChecklistQuestionRepository,
  CorrectionRepository,
  DashboardListFilter,
  PublishedListFilter,
  RevisionRepository,
} from "../../../domain/article-repository";
import type { ArticleRevision, Correction } from "../../../domain/article-revision";
import type { ChecklistQuestion } from "../../../domain/publish-rules";
import type { Language } from "../../../domain/working-copy";

/** Deep copy, so a use case that throws after changing an entity doesn't change what is "stored". */
function clone(article: Article): Article {
  return new Article(
    structuredClone(article.props),
    article.translations.map((translation) => new ArticleTranslation(structuredClone(translation.props))),
  );
}

export class InMemoryArticleRepository implements ArticleRepository {
  rows = new Map<string, Article>();

  /** Revisions are needed only by listPublished (the published text). */
  constructor(private readonly revisions?: InMemoryRevisionRepository) {}

  async findById(id: string) {
    const found = this.rows.get(id);
    return found ? clone(found) : null;
  }
  async findBySlug(slug: string) {
    const found = [...this.rows.values()].find((article) => article.props.slug === slug);
    return found ? clone(found) : null;
  }
  async findByClientRequestId(clientRequestId: string) {
    const found = [...this.rows.values()].find((article) => article.props.clientRequestId === clientRequestId);
    return found ? clone(found) : null;
  }
  async findByTranslationId(translationId: string) {
    const found = [...this.rows.values()].find((article) => article.translations.some((t) => t.props.id === translationId));
    return found ? clone(found) : null;
  }
  async save(article: Article) {
    const stored = this.rows.get(article.id);
    if (stored && stored.props.rowVersion !== article.props.rowVersion) throw new ArticleChangedError();
    article.props.rowVersion += 1;
    this.rows.set(article.id, clone(article));
  }
  async saveLock(translationId: string, lock: EditLock | null) {
    for (const article of this.rows.values()) {
      const translation = article.translations.find((t) => t.props.id === translationId);
      if (translation) translation.props.lock = lock ? { ...lock } : null;
    }
  }
  async slugExists(slug: string, excludeArticleId?: string) {
    return [...this.rows.values()].some((article) => article.props.slug === slug && article.id !== excludeArticleId);
  }
  async listForDashboard(filter: DashboardListFilter) {
    const own = (article: Article) => !filter.onlyAuthorId || article.isAuthor(filter.onlyAuthorId);
    const all = [...this.rows.values()].filter(own);
    const matches = all.filter((article) => {
      const ts = article.translations;
      if (filter.status === "archived") {
        if (!article.isArchived) return false;
      } else {
        if (article.isArchived) return false;
        if (filter.status && !ts.some((t) => t.status === filter.status)) return false;
      }
      if (filter.language && !ts.some((t) => t.props.language === filter.language)) return false;
      if (filter.sectionId && article.props.sectionId !== filter.sectionId) return false;
      if (filter.storyFileId && !article.props.storyFileIds.includes(filter.storyFileId)) return false;
      if (filter.type && article.props.type !== filter.type) return false;
      if (filter.missingTranslation && ts.length > 1) return false;
      if (filter.waitingForReview && !ts.some((t) => t.status === "ready_for_review")) return false;
      if (filter.q && !ts.some((t) => t.props.copy.title.toLowerCase().includes(filter.q!.toLowerCase()))) return false;
      return true;
    });
    const sorted = matches.sort((a, b) => b.props.updatedAt.getTime() - a.props.updatedAt.getTime());
    const start = (filter.page - 1) * filter.pageSize;
    return {
      items: sorted.slice(start, start + filter.pageSize).map(clone),
      total: matches.length,
      waitingForReview: all.filter((a) => !a.isArchived && a.translations.some((t) => t.status === "ready_for_review")).length,
    };
  }
  async findDueScheduled(now: Date, limit: number) {
    const due: { articleId: string; language: Language; at: number }[] = [];
    for (const article of this.rows.values()) {
      for (const t of article.translations) {
        if (t.status === "scheduled" && t.props.scheduledAt && t.props.scheduledAt <= now) {
          due.push({ articleId: article.id, language: t.props.language, at: t.props.scheduledAt.getTime() });
        }
      }
    }
    return due.sort((a, b) => a.at - b.at).slice(0, limit).map(({ articleId, language }) => ({ articleId, language }));
  }

  async listPublished(filter: PublishedListFilter) {
    const rows = [...this.rows.values()]
      .filter((a) => !a.isArchived)
      .filter((a) => !filter.sectionId || a.props.sectionId === filter.sectionId)
      .filter((a) => !filter.tagId || a.props.tagIds.includes(filter.tagId))
      .filter((a) => !filter.storyFileId || a.props.storyFileIds.includes(filter.storyFileId))
      .filter((a) => !filter.types || (a.props.type !== null && filter.types.includes(a.props.type)))
      .filter((a) => !filter.ids || filter.ids.includes(a.id))
      .flatMap((a) => {
        const t = a.findTranslation(filter.language);
        const revision = this.revisions?.rows.find((r) => r.id === t?.props.publishedRevisionId);
        if (filter.q && !t?.props.copy.title.toLowerCase().includes(filter.q.toLowerCase())) return [];
        return t?.isPublished && revision ? [{ article: clone(a), translation: t, snapshot: structuredClone(revision.snapshot) }] : [];
      })
      .sort((x, y) => y.translation.props.firstPublishedAt!.getTime() - x.translation.props.firstPublishedAt!.getTime() || (y.article.id > x.article.id ? 1 : -1));
    const start = (filter.page - 1) * filter.pageSize;
    return { items: rows.slice(start, start + filter.pageSize).map((row) => ({ ...row, translation: row.article.translation(filter.language) })), total: rows.length };
  }

  private counts(articles: Article[]): ArticleCounts {
    const live = articles.filter((a) => !a.isArchived);
    const published = (language: Language) =>
      live.filter((a) => a.translations.some((t) => t.props.language === language && t.isPublished)).length;
    return { total: articles.length, published: { ar: published("ar"), en: published("en") } };
  }
  async sectionUsage(sectionIds?: readonly string[]) {
    const ids = sectionIds ?? [...new Set([...this.rows.values()].map((a) => a.props.sectionId).filter((id): id is string => !!id))];
    const result = new Map<string, ArticleCounts>();
    for (const id of ids) {
      const articles = [...this.rows.values()].filter((a) => a.props.sectionId === id);
      if (articles.length) result.set(id, this.counts(articles));
    }
    return result;
  }
  async tagUsage(tagIds: readonly string[]) {
    const result = new Map<string, ArticleCounts>();
    for (const id of tagIds) {
      const articles = [...this.rows.values()].filter((a) => a.props.tagIds.includes(id));
      if (articles.length) result.set(id, this.counts(articles));
    }
    return result;
  }
  async lastPublishedAt(kind: "section" | "tag", language: Language) {
    const result = new Map<string, Date>();
    for (const article of this.rows.values()) {
      const t = article.findTranslation(language);
      if (!t?.isPublished || article.isArchived) continue;
      const at = t.props.visibleUpdatedAt ?? t.props.firstPublishedAt!;
      const keys = kind === "section" ? (article.props.sectionId ? [article.props.sectionId] : []) : article.props.tagIds;
      for (const key of keys) if (!result.has(key) || result.get(key)! < at) result.set(key, at);
    }
    return result;
  }
  async moveTagLinks(fromTagId: string, toTagId: string) {
    const moved: string[] = [];
    for (const article of this.rows.values()) {
      if (!article.props.tagIds.includes(fromTagId)) continue;
      moved.push(article.id);
      const next = article.props.tagIds.map((id) => (id === fromTagId ? toTagId : id));
      article.props.tagIds = [...new Set(next)];
    }
    return moved;
  }
  async factsFor(articleIds: readonly string[]) {
    return articleIds.flatMap((id) => {
      const article = this.rows.get(id);
      if (!article) return [];
      return [
        {
          articleId: id,
          slug: article.props.slug,
          type: article.props.type,
          archived: article.isArchived,
          translations: article.translations.map((t) => ({
            language: t.props.language,
            status: t.props.status,
            published: t.isPublished && !article.isArchived,
            title: t.props.copy.title,
            firstPublishedAt: t.props.firstPublishedAt,
          })),
        },
      ];
    });
  }
  async storyFileLinks(storyFileIds: readonly string[]) {
    return new Map(storyFileIds.map((fileId) => [fileId, [...this.rows.values()].filter((a) => a.props.storyFileIds.includes(fileId)).map((a) => a.id)]));
  }
  async removeStoryFileLinks(storyFileId: string) {
    const changed: string[] = [];
    for (const article of this.rows.values()) {
      if (!article.props.storyFileIds.includes(storyFileId)) continue;
      changed.push(article.id);
      article.props.storyFileIds = article.props.storyFileIds.filter((id) => id !== storyFileId);
    }
    return changed;
  }
  async removeTagLinks(tagId: string) {
    const moved: string[] = [];
    for (const article of this.rows.values()) {
      if (!article.props.tagIds.includes(tagId)) continue;
      moved.push(article.id);
      article.props.tagIds = article.props.tagIds.filter((id) => id !== tagId);
    }
    return moved;
  }
  async moveSectionArticles(fromSectionId: string, toSectionId: string) {
    const moved: string[] = [];
    for (const article of this.rows.values()) {
      if (article.props.sectionId !== fromSectionId) continue;
      moved.push(article.id);
      article.props.sectionId = toSectionId;
    }
    return moved;
  }
}

export class InMemoryRevisionRepository implements RevisionRepository {
  rows: ArticleRevision[] = [];

  async add(revision: Omit<ArticleRevision, "version">) {
    const version = this.rows.filter((row) => row.translationId === revision.translationId).length + 1;
    const saved = { ...structuredClone(revision), version };
    this.rows.push(saved);
    return structuredClone(saved);
  }
  async findById(id: string) {
    const found = this.rows.find((row) => row.id === id);
    return found ? structuredClone(found) : null;
  }
  async listForTranslation(translationId: string) {
    return this.rows.filter((row) => row.translationId === translationId).sort((a, b) => b.version - a.version).map((row) => structuredClone(row));
  }
}

export class InMemoryCorrectionRepository implements CorrectionRepository {
  rows: Correction[] = [];

  /** Articles, to join corrections with the published title and slug like the database does. */
  constructor(private readonly articles?: InMemoryArticleRepository) {}

  async add(correction: Correction) {
    this.rows.push({ ...correction });
  }
  async findById(id: string) {
    const found = this.rows.find((row) => row.id === id);
    return found ? { ...found } : null;
  }
  async updateDescription(id: string, description: string) {
    const row = this.rows.find((item) => item.id === id);
    if (row) row.description = description;
  }
  async listForTranslation(translationId: string) {
    return this.rows.filter((row) => row.translationId === translationId);
  }

  async listPublished(input: { language: Language; page: number; pageSize: number }) {
    const all = this.articles ? [...this.articles.rows.values()] : [];
    const items = this.rows
      .flatMap((row) => {
        const article = all.find((candidate) => candidate.translations.some((translation) => translation.props.id === row.translationId));
        const translation = article?.translations.find((candidate) => candidate.props.id === row.translationId);
        if (!article || !translation || translation.props.language !== input.language || translation.props.status !== "published" || article.props.archivedAt || !article.props.slug) return [];
        return [{ id: row.id, description: row.description, correctedAt: row.correctedAt, articleTitle: translation.props.copy.title, articleSlug: article.props.slug }];
      })
      .sort((a, b) => b.correctedAt.getTime() - a.correctedAt.getTime());
    return { items: items.slice((input.page - 1) * input.pageSize, input.page * input.pageSize), total: items.length };
  }
}

export const SEEDED_QUESTIONS: ChecklistQuestion[] = [
  { id: "q-amir", textAr: "تصريح للأمير؟", textEn: "Amir statement?", riskyAnswer: "yes", inBreakingChecklist: true, isActive: true, position: 1 },
  { id: "q-official", textAr: "مراسلات رسمية؟", textEn: "Official communications?", riskyAnswer: "yes", inBreakingChecklist: false, isActive: true, position: 2 },
  { id: "q-sources", textAr: "مصدرين؟", textEn: "Two sources?", riskyAnswer: "no", inBreakingChecklist: true, isActive: true, position: 3 },
  { id: "q-named", textAr: "اتهام بالاسم؟", textEn: "Named person?", riskyAnswer: "yes", inBreakingChecklist: true, isActive: true, position: 5 },
  { id: "q-sponsored", textAr: "ممول؟", textEn: "Sponsored?", riskyAnswer: null, inBreakingChecklist: false, isActive: true, position: 6 },
];

/** Answers that are all safe for the seeded questions. */
export const SAFE_ANSWERS = [
  { questionId: "q-amir", answer: false },
  { questionId: "q-official", answer: false },
  { questionId: "q-sources", answer: true },
  { questionId: "q-named", answer: false },
  { questionId: "q-sponsored", answer: false },
];

export class InMemoryChecklistQuestionRepository implements ChecklistQuestionRepository {
  rows: ChecklistQuestion[] = SEEDED_QUESTIONS.map((question) => ({ ...question }));

  async list() {
    return this.rows.map((row) => ({ ...row })).sort((a, b) => a.position - b.position);
  }
  async replace(questions: readonly ChecklistQuestion[]) {
    const keep = new Set(questions.map((question) => question.id));
    const inactive = this.rows.filter((row) => !keep.has(row.id)).map((row) => ({ ...row, isActive: false }));
    this.rows = [...questions.map((question) => ({ ...question })), ...inactive];
  }
}

export class InMemoryPreviewLinkRepository {
  rows: import("../../../domain/article-repository").PreviewLink[] = [];
  async add(link: import("../../../domain/article-repository").PreviewLink) {
    this.rows.push({ ...link });
  }
  async findByTokenHash(tokenHash: string) {
    return this.rows.find((row) => row.tokenHash === tokenHash) ?? null;
  }
  async listActive(translationId: string, now: Date) {
    return this.rows.filter((row) => row.translationId === translationId && row.expiresAt > now);
  }
  async delete(id: string, translationId: string) {
    const before = this.rows.length;
    this.rows = this.rows.filter((row) => !(row.id === id && row.translationId === translationId));
    return this.rows.length < before;
  }
  async deleteExpiredBefore(cutoff: Date) {
    const before = this.rows.length;
    this.rows = this.rows.filter((row) => row.expiresAt >= cutoff);
    return before - this.rows.length;
  }
}
