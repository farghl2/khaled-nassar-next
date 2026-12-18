import { createRealtimeHandler } from "@/server/modules/analytics";
import { actorResolver, useCases } from "@/server/composition/composition-root";

/** A-STATS-10: needs `analytics`. */
export const GET = createRealtimeHandler(useCases.getRealtime, actorResolver);
