import { cacheLife, cacheTag } from "next/cache";
import { useCases } from "@/server/composition/composition-root";
import type { Language } from "@/shared/config/languages";
import type { PublishedArticleView } from "@/shared/contracts/public-articles.contract";

/**
 * The article page's data, cached until a public change expires it (spec 03 §2.5): tagged by slug first
 * (so a slug that isn't published yet refreshes when it is) and by article id.
 */
export async function loadPublishedArticle(language: Language, slug: string): Promise<PublishedArticleView | null> {
  "use cache";
  cacheLife("max");
  cacheTag(`article-slug:${language}:${slug}`);
  const view = await useCases.getPublishedArticle().execute({ language, slug });
  if (view) cacheTag(`article:${view.articleId}`);
  return view;
}
