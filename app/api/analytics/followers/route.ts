import { createListFollowersHandler, createSaveFollowersHandler } from "@/server/modules/analytics";
import { actorResolver, useCases } from "@/server/composition/composition-root";

/** A-STATS-12: reading needs `analytics`, saving needs `followers`. */
export const GET = createListFollowersHandler(useCases.listFollowerCounts, actorResolver);
export const POST = createSaveFollowersHandler(useCases.saveFollowerCounts, actorResolver);
