import { createHomeCardHandler } from "@/server/modules/analytics";
import { actorResolver, useCases } from "@/server/composition/composition-root";

/** The dashboard home card: needs `analytics` or `followers`. */
export const GET = createHomeCardHandler(useCases.getAnalyticsHomeCard, actorResolver);
