import type { PublishedArticleView } from "@/shared/contracts/public-articles.contract";
import type { ArticleRepository, RevisionRepository } from "../domain/article-repository";
import type { Language } from "../domain/working-copy";
import type { ReadableArticle } from "./readable-article";

/**
 * The article page (spec 03 §4, F-R01): the published revision's text with the live shared fields.
 * Null when the article isn't published in that language (the proxy has already answered 301/404/410).
 */
export class GetPublishedArticle {
  constructor(
    private readonly articles: ArticleRepository,
    private readonly revisions: RevisionRepository,
    private readonly readable: ReadableArticle,
  ) {}

  async execute(input: { slug: string; language: Language }): Promise<PublishedArticleView | null> {
    const article = await this.articles.findBySlug(input.slug);
    const translation = article?.findTranslation(input.language);
    if (!article || !translation?.isPublished || article.isArchived || !translation.props.publishedRevisionId) return null;
    const revision = await this.revisions.findById(translation.props.publishedRevisionId);
    return revision ? this.readable.build(article, translation, revision.snapshot) : null;
  }
}
