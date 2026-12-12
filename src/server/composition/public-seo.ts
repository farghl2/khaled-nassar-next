import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { buildSitemapIndex } from "@/server/modules/site-settings";
import { CACHE_TAGS } from "@/server/platform/cache-revalidation/cache-tags";
import { siteUrl, useCases } from "./composition-root";

/** "ar" | "en": server layers don't import shared/config (ADR 011). */
type Language = "ar" | "en";

/**
 * Cached SEO reads for the public pages and machine files (spec 08 §3.6, §4): a page view never reads
 * settings from the database; saving a group refreshes its tag at once.
 */

export async function loadSeoDefaults(language: Language) {
  "use cache";
  cacheLife("max");
  cacheTag(CACHE_TAGS.settings("seo"), CACHE_TAGS.settings("identity"), CACHE_TAGS.settings("social"));
  return useCases.getSeoDefaults().execute({ language });
}

export async function loadPublisherProfile(language: Language) {
  "use cache";
  cacheLife("max");
  cacheTag(CACHE_TAGS.settings("seo"), CACHE_TAGS.settings("identity"), CACHE_TAGS.settings("social"), CACHE_TAGS.settings("about"), CACHE_TAGS.pages);
  return useCases.getPublisherProfile().execute({ language });
}

export async function loadRobotsTxt() {
  "use cache";
  cacheLife("max");
  cacheTag(CACHE_TAGS.settings("seo"), CACHE_TAGS.settings("ai_crawlers"));
  return useCases.getRobotsTxt().execute();
}

export async function loadLlmsTxt() {
  "use cache";
  cacheLife("max");
  cacheTag(CACHE_TAGS.settings("seo"), CACHE_TAGS.settings("identity"), CACHE_TAGS.settings("about"), CACHE_TAGS.pages);
  return useCases.getLlmsTxt().execute();
}

export async function loadSitemapIndex() {
  return buildSitemapIndex(siteUrl());
}

/** This module's pages in a language's sitemap: home, files, opinion, About, corrections, static pages. */
export async function loadStaticSitemapEntries(language: Language) {
  "use cache";
  cacheLife("max");
  cacheTag(CACHE_TAGS.pages);
  return useCases.listStaticSitemapEntries().execute({ language });
}

export async function loadIndexNowKey() {
  "use cache";
  cacheLife("max");
  cacheTag(CACHE_TAGS.settings("seo"));
  return useCases.getIndexNowKey().execute();
}

type SitemapEntry = { path: string; lastModified: Date | null };
type SitemapProvider = (language: Language) => Promise<SitemapEntry[]>;

/**
 * Every module's pages for a language's sitemap, after the articles (spec 08 §2.10: each module gives
 * its own). A path given twice keeps the entry that knows when it changed.
 */
export function sitemapEntriesFrom(providers: readonly SitemapProvider[]): SitemapProvider {
  return async (language) => {
    const byPath = new Map<string, SitemapEntry>();
    for (const entries of await Promise.all(providers.map((provider) => provider(language)))) {
      for (const entry of entries) {
        const known = byPath.get(entry.path);
        if (!known || (!known.lastModified && entry.lastModified)) byPath.set(entry.path, entry);
      }
    }
    return [...byPath.values()];
  };
}
