import { createStoryFileOptionsHandler } from "@/server/modules/story-files";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createStoryFileOptionsHandler(useCases.storyFileOptions, actorResolver);
