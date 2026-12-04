import { createStoryFileStatusHandler } from "@/server/modules/story-files";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const POST = createStoryFileStatusHandler(useCases.retryStoryFileRefresh, actorResolver);
