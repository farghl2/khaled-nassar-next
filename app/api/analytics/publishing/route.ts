import { createReportHandler } from "@/server/modules/analytics";
import { actorResolver, useCases } from "@/server/composition/composition-root";

/** Spec 11 §5: needs `analytics`. */
export const GET = createReportHandler(useCases.getPublishingActivity, actorResolver);
