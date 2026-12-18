import { createListLiveHandler, createStartLiveHandler } from "@/server/modules/live";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createListLiveHandler(useCases.listLiveCoverages, actorResolver);
export const POST = createStartLiveHandler(useCases.startLiveCoverage, actorResolver);
