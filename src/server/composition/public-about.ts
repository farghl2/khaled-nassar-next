import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { CACHE_TAGS } from "@/server/platform/cache-revalidation/cache-tags";
import { useCases } from "./composition-root";

/** "ar" | "en": server layers don't import shared/config (ADR 011). */
type Language = "ar" | "en";

/**
 * The About page's content (spec 08 §3.6, §4 GetAboutPage): cached, refreshed at once when the About,
 * social or identity settings are saved.
 */
export async function loadAboutPage(language: Language) {
  "use cache";
  cacheLife("max");
  cacheTag(CACHE_TAGS.settings("about"), CACHE_TAGS.settings("social"), CACHE_TAGS.settings("identity"));
  return useCases.getAboutPage().execute({ language });
}

/**
 * Cards for the selected articles, in the saved order; ones no longer published in the language are left
 * out. Tagged with the language's article lists, which spec 03 expires on every public change.
 */
export async function loadArticleCards(language: Language, articleIds: readonly string[]) {
  "use cache";
  cacheLife("hours");
  cacheTag(`articles:list:${language}`, CACHE_TAGS.settings("about"));
  if (articleIds.length === 0) return [];
  return useCases.listArticleCards().execute({ language, articleIds });
}
