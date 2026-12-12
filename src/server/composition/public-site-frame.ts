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
  cacheTag(CACHE_TAGS.settings("identity"), CACHE_TAGS.settings("menu"), CACHE_TAGS.settings("social"), CACHE_TAGS.settings("integrations"), CACHE_TAGS.sections, CACHE_TAGS.pages);
  return useCases.getSiteFrame().execute({ language });
}

/** The visible home blocks in the saved order (spec 08 §4, GetHomeLayout); refreshed when `home` is saved. */
export async function loadHomeLayout() {
  "use cache";
  cacheLife("max");
  cacheTag(CACHE_TAGS.settings("home"));
  return useCases.getHomeLayout().execute();
}

/** The WhatsApp template and channels and the X handle, for spec 03's share buttons and metadata. */
export async function loadSharingDefaults() {
  "use cache";
  cacheLife("max");
  cacheTag(CACHE_TAGS.settings("social"));
  return useCases.getSharingDefaults().execute();
}
