import { ArticleCardList } from "@/features/article-cards";
import type { Language } from "@/shared/config/languages";
import { createI18n } from "@/shared/i18n/create-i18n";
import { loadRelatedArticles } from "./article-data";

/** Three related articles at the end of the article (R-ART-07). */
export async function RelatedArticles({ language, articleId }: { language: Language; articleId: string }) {
  const related = await loadRelatedArticles(language, articleId);
  if (!related.length) return null;
  const { t } = createI18n(language);
  return (
    <section aria-labelledby="related-title">
      <h2 id="related-title" className="font-display text-xl font-bold">{t("article.related")}</h2>
      <ArticleCardList cards={related} labels={{ minRead: (count) => t("article.minRead", { count }), sponsoredBy: t("article.sponsoredBy") }} />
    </section>
  );
}
