import { createDeleteTimelineEventHandler, createUpdateTimelineEventHandler } from "@/server/modules/story-files";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const PATCH = createUpdateTimelineEventHandler(useCases.updateTimelineEvent, actorResolver);
export const DELETE = createDeleteTimelineEventHandler(useCases.deleteTimelineEvent, actorResolver);
