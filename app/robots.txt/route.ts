import { createRobotsTxtHandler } from "@/server/modules/site-settings";
import { loadRobotsTxt } from "@/server/composition/public-seo";

export const GET = createRobotsTxtHandler(loadRobotsTxt);
