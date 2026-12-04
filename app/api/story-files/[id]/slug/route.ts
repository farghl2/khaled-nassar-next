import { createChangeStoryFileSlugHandler } from "@/server/modules/story-files";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const PUT = createChangeStoryFileSlugHandler(useCases.changeStoryFileSlug, actorResolver);
