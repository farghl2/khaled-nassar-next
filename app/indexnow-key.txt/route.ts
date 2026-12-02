import { createIndexNowKeyHandler } from "@/server/modules/articles";
import { indexNowKey } from "@/server/composition/composition-root";

export const GET = createIndexNowKeyHandler(indexNowKey);
