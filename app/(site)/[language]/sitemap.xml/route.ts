import { createArticleSitemapHandler } from "@/server/modules/articles";
import { siteUrl, useCases } from "@/server/composition/composition-root";
import { loadBriefSitemapEntries } from "@/server/composition/public-brief";
import { loadLiveSitemapEntries } from "@/server/composition/public-live";
import { loadStaticSitemapEntries, sitemapEntriesFrom } from "@/server/composition/public-seo";
import { loadStoryFileSitemapEntries } from "@/server/composition/public-story-files";
import { loadWorksSitemapEntries } from "@/server/composition/public-works";

export const GET = createArticleSitemapHandler(useCases.listPublishedArticles, siteUrl, sitemapEntriesFrom([loadStaticSitemapEntries, loadStoryFileSitemapEntries, loadBriefSitemapEntries, loadLiveSitemapEntries, loadWorksSitemapEntries]));
