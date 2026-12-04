import { createArticleSitemapHandler } from "@/server/modules/articles";
import { siteUrl, useCases } from "@/server/composition/composition-root";
import { loadStoryFileSitemapEntries } from "@/server/composition/public-story-files";

export const GET = createArticleSitemapHandler(useCases.listPublishedArticles, siteUrl, loadStoryFileSitemapEntries);
