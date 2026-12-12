import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { CACHE_TAGS } from "@/server/platform/cache-revalidation/cache-tags";
import { useCases } from "./composition-root";

/** "ar" | "en": server layers don't import shared/config (ADR 011). */
type Language = "ar" | "en";


/**
 * The public frame for a language (spec 08 §3.6, §4): cached, so a page view never reads settings from the
 * database. Saving a group refreshes its tag at once. "days" (not "max") so the copyright year moves on.
 */
export async function loadSiteFrame(language: Language) {
  "use cache";
  cacheLife("days");
  cacheTag(CACHE_TAGS.settings("identity"), CACHE_TAGS.settings("menu"), CACHE_TAGS.settings("social"), CACHE_TAGS.sections, CACHE_TAGS.pages);
  return useCases.getSiteFrame().execute({ language });
}
