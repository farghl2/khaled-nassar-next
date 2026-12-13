import { createPinLeadStoryHandler, createRemoveLeadStoryPinHandler } from "@/server/modules/live";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const PUT = createPinLeadStoryHandler(useCases.pinLeadStory, actorResolver);
export const DELETE = createRemoveLeadStoryPinHandler(useCases.removeLeadStoryPin, actorResolver);
