import { createArticleReportHandler } from "@/server/modules/analytics";
import { actorResolver, useCases } from "@/server/composition/composition-root";

/** A-STATS-07: needs `analytics`. */
export const GET = createArticleReportHandler(useCases.getArticleReport, actorResolver);
