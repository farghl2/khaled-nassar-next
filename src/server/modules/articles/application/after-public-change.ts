import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { ArticleRepository } from "../domain/article-repository";
import type { Language } from "../domain/working-copy";
import { NoIndexNow, type IndexNowClient, type PublicRefresh } from "./ports/article-ports";

/**
 * After a change readers see is saved: refresh the cached pages; when that fails, mark each language so
 * the editor shows "Readers may still see the old version" (F-S03). The saved change always stands.
 * Then the article's URLs are sent to IndexNow (T-AI-05).
 */
export class AfterPublicChange {
  constructor(
    private readonly articles: ArticleRepository,
    private readonly refresh: PublicRefresh,
    private readonly clock: ClockPort,
    private readonly indexNow: IndexNowClient = new NoIndexNow(),
    private readonly siteUrl = "",
  ) {}

  async run(articleId: string, languages: readonly Language[], tags: readonly string[]): Promise<void> {
    const { ok } = await this.refresh.refresh(tags);
    const article = await this.articles.findById(articleId);
    if (!article) return;
    let changed = false;
    for (const language of languages) {
      const translation = article.findTranslation(language);
      if (!translation) continue;
      const next = ok ? null : this.clock.now();
      if ((translation.props.refreshFailedAt === null) !== (next === null)) {
        translation.props.refreshFailedAt = next;
        changed = true;
      }
    }
    if (changed) await this.articles.save(article);
    if (article.props.slug && this.siteUrl) {
      await this.indexNow.submit(languages.map((language) => new URL(`/${language}/articles/${article.props.slug}`, this.siteUrl).toString()));
    }
  }
}
