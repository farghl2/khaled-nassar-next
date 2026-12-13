import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { CACHE_TAGS } from "@/server/platform/cache-revalidation/cache-tags";
import { briefCacheProfile } from "./brief-cache-lifetime";
import { useCases } from "./composition-root";
import { leadStoryCacheSeconds } from "./lead-story-cache-lifetime";

/** "ar" | "en": server layers don't import shared/config (ADR 011). */
type Language = "ar" | "en";

/**
 * The home page's lead story (spec 06 §2.12): the pin, else the newest article. Tagged `home-pin:{lang}`
 * (pinning and removing), the language's article lists (publishing and unpublishing, spec 03) and the
 * article itself; cached until the pin ends (ADR 016). The cache profile is the brief's: same rules.
 */
export async function loadLeadStory(language: Language) {
  "use cache";
  cacheTag(CACHE_TAGS.homePin(language), `articles:list:${language}`);
  const result = await useCases.getPublicLeadStory().execute({ language });
  if (result.article) cacheTag(CACHE_TAGS.article(result.article.articleId));
  cacheLife(briefCacheProfile(leadStoryCacheSeconds(result.nextChangeAt, new Date())));
  return result;
}
