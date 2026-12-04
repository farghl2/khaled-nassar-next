import type { ArticleRepository } from "../domain/article-repository";
import type { SlugAvailability } from "./ports/article-ports";

/** Slugs used by other articles. The redirects module adds old URLs later (spec 03 §2.6). */
export class ArticleSlugAvailability implements SlugAvailability {
  constructor(
    private readonly articles: ArticleRepository,
    private readonly isReserved: (slug: string) => Promise<boolean> = async () => false,
  ) {}

  async isTaken(slug: string, excludeArticleId?: string): Promise<boolean> {
    return (await this.articles.slugExists(slug, excludeArticleId)) || (await this.isReserved(slug));
  }
}
