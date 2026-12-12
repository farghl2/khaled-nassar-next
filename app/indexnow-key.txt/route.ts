import { createIndexNowKeyHandler } from "@/server/modules/articles";
import { loadIndexNowKey } from "@/server/composition/public-seo";

export const GET = createIndexNowKeyHandler(loadIndexNowKey);
