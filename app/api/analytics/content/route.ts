import { createContentReportHandler } from "@/server/modules/analytics";
import { actorResolver, useCases } from "@/server/composition/composition-root";

/** A-STATS-06: needs `analytics`. */
export const GET = createContentReportHandler(useCases.getContentTable, actorResolver);
