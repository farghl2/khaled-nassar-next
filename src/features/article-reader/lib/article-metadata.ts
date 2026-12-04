import type { Metadata } from "next";
import type { Language } from "@/shared/config/languages";
import type { PublishedArticleView } from "@/shared/contracts/public-articles.contract";

const LOCALE: Record<Language, string> = { ar: "ar-KW", en: "en-US" };

/**
 * Title, description, canonical, hreflang (only for a published translation, x-default to Arabic) and
 * Open Graph / X cards in the article's language (T-SEO-01, R-ART-05).
 */
export function articleMetadata(view: PublishedArticleView): Metadata {
  const language = view.language as Language;
  const path = `/${language}/articles/${view.slug}`;
  const languages: Record<string, string> = { [LOCALE[language]]: path };
  if (view.otherLanguage) languages[LOCALE[view.otherLanguage.language]] = `/${view.otherLanguage.language}/articles/${view.slug}`;
  if (view.otherLanguage || language === "ar") languages["x-default"] = `/ar/articles/${view.slug}`;
  // The landscape share card (A-ART-08) is the link preview; the version in the URL busts caches on change.
  const image = [{ url: `${path}/card/landscape?v=${encodeURIComponent(view.updatedAt ?? view.publishedAt)}`, width: 1200, height: 630 }];
  return {
    title: view.metaTitle,
    description: view.metaDescription,
    alternates: { canonical: path, languages },
    openGraph: {
      type: "article",
      title: view.metaTitle,
      description: view.metaDescription,
      url: path,
      locale: LOCALE[language].replace("-", "_"),
      publishedTime: view.publishedAt,
      modifiedTime: view.updatedAt ?? view.publishedAt,
      images: image,
    },
    twitter: { card: "summary_large_image", title: view.metaTitle, description: view.metaDescription, images: image.map((item) => item.url) },
  };
}
