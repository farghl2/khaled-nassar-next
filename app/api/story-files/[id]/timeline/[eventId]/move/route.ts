import { createMoveTimelineEventHandler } from "@/server/modules/story-files";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const POST = createMoveTimelineEventHandler(useCases.moveTimelineEvent, actorResolver);
