import { createRecordArticleViewHandler } from "@/server/modules/analytics";
import { useCases } from "@/server/composition/composition-root";

/** The platform view counter's beacon (T-DATA-01, spec 11 §2.3). */
export const POST = createRecordArticleViewHandler(useCases.recordArticleView);
