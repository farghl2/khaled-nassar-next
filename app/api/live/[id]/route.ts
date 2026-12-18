import { createGetLiveHandler, createUpdateLiveHandler } from "@/server/modules/live";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createGetLiveHandler(useCases.getLiveCoverage, actorResolver);
export const PATCH = createUpdateLiveHandler(useCases.updateLiveCoverage, actorResolver);
