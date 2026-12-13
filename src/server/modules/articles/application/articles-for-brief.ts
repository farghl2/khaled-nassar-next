import type { ArticleRepository, PublishedRow, RevisionRepository } from "../domain/article-repository";
import { richTextToPlain } from "../domain/body-blocks";
import type { RevisionSnapshot } from "../domain/article-revision";
import type { ArticleType } from "@/shared/vocabulary/article-types";
import type { Language } from "../domain/working-copy";

/** A published article in one language, as a brief item links it. */
export type ArticleCardForBrief = { articleId: string; slug: string; title: string; type: string | null; publishedAt: Date };

/** What a linked article offers to fill a brief item: its "What happened" points and "Why it matters". */
export type ArticlePrefillForBrief = { whatHappened: string[]; whyItMatters: string | null };

const MAX_SEARCH_RESULTS = 20;

function prefillOf(snapshot: RevisionSnapshot): ArticlePrefillForBrief {
  const whyBlock = snapshot.body.find((block) => block.type === "why_it_matters");
  const whyItMatters = whyBlock?.type === "why_it_matters" ? richTextToPlain(whyBlock.content).trim() : "";
  return { whatHappened: [...snapshot.whatHappened], whyItMatters: whyItMatters || null };
}

function cardOf(row: PublishedRow): ArticleCardForBrief {
  return {
    articleId: row.article.id,
    slug: row.article.props.slug ?? "",
    title: row.snapshot.title,
    type: row.article.props.type,
    publishedAt: row.translation.props.firstPublishedAt ?? row.translation.props.updatedAt,
  };
}

/**
 * The articles module's side of spec 06's PublishedArticles port (spec 06 §2, articles item 3), like
 * ArticlesForStoryFiles for spec 05. The brief and live modules call it, so someone with `brief` but not
 * `viewContent` can still link articles. Only articles published in the language, never archived ones.
 */
export class ArticlesForBrief {
  constructor(
    private readonly articles: ArticleRepository,
    private readonly revisions: RevisionRepository,
  ) {}

  /** Published cards of the ids, in the order given; missing or unpublished ids are left out. */
  async cardsByIds(input: { ids: readonly string[]; language: Language }): Promise<ArticleCardForBrief[]> {
    if (input.ids.length === 0) return [];
    const { items } = await this.articles.listPublished({ language: input.language, ids: input.ids, page: 1, pageSize: input.ids.length });
    const byId = new Map(items.map((row) => [row.article.id, cardOf(row)]));
    return input.ids.flatMap((id) => {
      const card = byId.get(id);
      return card ? [card] : [];
    });
  }

  /**
   * Published articles whose headline contains `q`, newest first, at most 20, each with its prefill. With
   * `types`, only articles of those types (the breaking banner's search, spec 06 §8.2).
   */
  async search(input: { language: Language; q: string; limit: number; types?: readonly ArticleType[] }): Promise<(ArticleCardForBrief & { prefill: ArticlePrefillForBrief })[]> {
    const pageSize = Math.min(Math.max(input.limit, 1), MAX_SEARCH_RESULTS);
    const q = input.q.trim();
    const { items } = await this.articles.listPublished({ language: input.language, ...(q ? { q } : {}), ...(input.types ? { types: input.types } : {}), page: 1, pageSize });
    return items.map((row) => ({ ...cardOf(row), prefill: prefillOf(row.snapshot) }));
  }

  /** From the published revision of that language; null when the article isn't published in it. */
  async briefPrefill(input: { articleId: string; language: Language }): Promise<ArticlePrefillForBrief | null> {
    const article = await this.articles.findById(input.articleId);
    const translation = article?.findTranslation(input.language);
    if (!article || article.isArchived || !translation?.isPublished || !translation.props.publishedRevisionId) return null;
    const revision = await this.revisions.findById(translation.props.publishedRevisionId);
    return revision ? prefillOf(revision.snapshot) : null;
  }
}
