import { createAddTimelineEventHandler } from "@/server/modules/story-files";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const POST = createAddTimelineEventHandler(useCases.addTimelineEvent, actorResolver);
