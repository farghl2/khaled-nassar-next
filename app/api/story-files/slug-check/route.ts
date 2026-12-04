import { createCheckStoryFileSlugHandler } from "@/server/modules/story-files";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createCheckStoryFileSlugHandler(useCases.checkStoryFileSlug, actorResolver);
