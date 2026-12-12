import { createSitemapIndexHandler } from "@/server/modules/site-settings";
import { loadSitemapIndex } from "@/server/composition/public-seo";

export const GET = createSitemapIndexHandler(loadSitemapIndex);
