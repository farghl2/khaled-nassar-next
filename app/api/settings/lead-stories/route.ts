import { createGetLeadStoryPinsHandler } from "@/server/modules/live";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createGetLeadStoryPinsHandler(useCases.getLeadStoryPins, actorResolver);
