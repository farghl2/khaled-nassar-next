import { createLlmsTxtHandler } from "@/server/modules/site-settings";
import { loadLlmsTxt } from "@/server/composition/public-seo";

export const GET = createLlmsTxtHandler(loadLlmsTxt);
