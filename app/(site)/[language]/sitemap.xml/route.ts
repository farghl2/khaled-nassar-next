import { createArticleSitemapHandler } from "@/server/modules/articles";
import { siteUrl, useCases } from "@/server/composition/composition-root";

export const GET = createArticleSitemapHandler(useCases.listPublishedArticles, siteUrl);
