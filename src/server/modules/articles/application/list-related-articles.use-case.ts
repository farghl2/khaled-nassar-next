import type { PublishedArticleCard } from "@/shared/contracts/public-articles.contract";
import type { ArticleRepository } from "../domain/article-repository";
import type { Language } from "../domain/working-copy";
import type { ListPublishedArticles } from "./list-published-articles.use-case";

const COUNT = 3;
const PER_TAG = 10;

/**
 * Three related articles (R-ART-07): same story file first (spec 05 §2.9), then the most
 * shared tags, then the same section; newest first within each; same language; never the article itself.
 */
export class ListRelatedArticles {
  constructor(
    private readonly articles: ArticleRepository,
    private readonly published: ListPublishedArticles,
  ) {}

  async execute(input: { articleId: string; language: Language }): Promise<PublishedArticleCard[]> {
    const article = await this.articles.findById(input.articleId);
    if (!article) return [];
    const picked: PublishedArticleCard[] = [];
    const add = (card: PublishedArticleCard) => {
      if (picked.length < COUNT && card.articleId !== article.id && !picked.some((p) => p.articleId === card.articleId)) picked.push(card);
    };
    for (const storyFileId of article.props.storyFileIds) {
      if (picked.length >= COUNT) break;
      const inFile = await this.published.execute({ language: input.language, storyFileId, pageSize: COUNT + 1 });
      inFile.items.forEach(add);
    }
    const shared = new Map<string, { card: PublishedArticleCard; count: number }>();
    for (const tagId of picked.length < COUNT ? article.props.tagIds : []) {
      for (const card of (await this.published.execute({ language: input.language, tagId, pageSize: PER_TAG })).items) {
        if (card.articleId === article.id) continue;
        const entry = shared.get(card.articleId) ?? { card, count: 0 };
        entry.count += 1;
        shared.set(card.articleId, entry);
      }
    }
    const byTags = [...shared.values()]
      .sort((a, b) => b.count - a.count || b.card.publishedAt.localeCompare(a.card.publishedAt))
      .map((entry) => entry.card);
    byTags.forEach(add);
    if (picked.length < COUNT && article.props.sectionId) {
      const section = await this.published.execute({ language: input.language, sectionId: article.props.sectionId, pageSize: COUNT * 2 + 1 });
      section.items.forEach(add);
    }
    return picked;
  }
}
