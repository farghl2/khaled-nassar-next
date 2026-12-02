import type { ArticlePathResult } from "@/shared/contracts/public-articles.contract";
import type { ArticleRepository } from "../domain/article-repository";
import type { Language } from "../domain/working-copy";
import type { ArticleRedirects } from "./ports/article-ports";

/**
 * What `/{language}/articles/{slug}` is (spec 03 §2.5), for proxy.ts: live, a permanent redirect from an
 * old slug, gone (it was published in that language and isn't any more: 410), or missing (404).
 */
export class ResolveArticlePath {
  constructor(
    private readonly articles: ArticleRepository,
    private readonly redirects: ArticleRedirects,
  ) {}

  async execute(input: { slug: string; language: Language }): Promise<ArticlePathResult> {
    const article = await this.articles.findBySlug(input.slug);
    if (!article) {
      const to = await this.redirects.find(`/${input.language}/articles/${input.slug}`);
      return to ? { kind: "redirect", to } : { kind: "missing" };
    }
    const translation = article.findTranslation(input.language);
    if (translation?.isPublished && !article.isArchived) return { kind: "live", articleId: article.id };
    return translation?.wasEverPublished ? { kind: "gone" } : { kind: "missing" };
  }
}
