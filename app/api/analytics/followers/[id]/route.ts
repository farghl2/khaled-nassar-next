import { createDeleteFollowerHandler, createGetFollowerHandler, createUpdateFollowerHandler } from "@/server/modules/analytics";
import { actorResolver, useCases } from "@/server/composition/composition-root";

/** A-STATS-12: needs `followers`. */
export const GET = createGetFollowerHandler(useCases.getFollowerCount, actorResolver);
export const PATCH = createUpdateFollowerHandler(useCases.updateFollowerCount, actorResolver);
export const DELETE = createDeleteFollowerHandler(useCases.deleteFollowerCount, actorResolver);
