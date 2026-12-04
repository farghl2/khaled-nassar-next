import type { ArticleFacts, ArticleRepository } from "../domain/article-repository";

/**
 * The articles module's side of spec 05's LinkedArticles port (spec 05 §2.1, §2.12). The link table
 * `article_story_file` belongs to the articles module. Modules don't import each other's layers, so
 * this matches the port by shape; the composition root passes it where the story-files module expects it.
 */
export class ArticlesForStoryFiles {
  constructor(private readonly articles: ArticleRepository) {}

  async facts(articleIds: readonly string[]): Promise<Map<string, ArticleFacts>> {
    return new Map((await this.articles.factsFor(articleIds)).map((facts) => [facts.articleId, facts]));
  }

  async linkedArticleIds(storyFileIds: readonly string[]): Promise<Map<string, string[]>> {
    if (storyFileIds.length === 0) return new Map();
    return this.articles.storyFileLinks(storyFileIds);
  }

  /** Runs in the caller's transaction (deleting a draft file). */
  async removeAllLinks(storyFileId: string): Promise<void> {
    await this.articles.removeStoryFileLinks(storyFileId);
  }
}
