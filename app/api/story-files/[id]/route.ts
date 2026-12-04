import { createDeleteStoryFileHandler, createGetStoryFileHandler, createUpdateStoryFileHandler } from "@/server/modules/story-files";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createGetStoryFileHandler(useCases.getStoryFile, actorResolver);
export const PATCH = createUpdateStoryFileHandler(useCases.updateStoryFile, actorResolver);
export const DELETE = createDeleteStoryFileHandler(useCases.deleteStoryFile, actorResolver);
