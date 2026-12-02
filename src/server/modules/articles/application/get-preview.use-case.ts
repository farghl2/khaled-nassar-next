import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { PublishedArticleView } from "@/shared/contracts/public-articles.contract";
import type { ArticleRepository, PreviewLinkRepository } from "../domain/article-repository";
import type { PreviewTokens } from "./ports/article-ports";
import type { ReadableArticle } from "./readable-article";

/**
 * The secret preview page (A-ART-04): the working copy as readers would see it, without signing in,
 * while the link is valid. Null when the token is unknown or expired.
 */
export class GetPreview {
  constructor(
    private readonly articles: ArticleRepository,
    private readonly links: PreviewLinkRepository,
    private readonly tokens: PreviewTokens,
    private readonly readable: ReadableArticle,
    private readonly clock: ClockPort,
  ) {}

  async execute(input: { token: string }): Promise<PublishedArticleView | null> {
    if (!/^[A-Za-z0-9_-]{20,100}$/.test(input.token)) return null;
    const link = await this.links.findByTokenHash(this.tokens.hash(input.token));
    if (!link || link.expiresAt <= this.clock.now()) return null;
    const article = await this.articles.findByTranslationId(link.translationId);
    const translation = article?.translations.find((item) => item.props.id === link.translationId);
    if (!article || !translation) return null;
    return this.readable.build(article, translation, { ...translation.props.copy, ...article.sharedSnapshot(), cardLine: translation.props.cardLine }, { preview: true });
  }
}
