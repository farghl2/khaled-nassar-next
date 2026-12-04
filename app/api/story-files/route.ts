import { createCreateStoryFileHandler, createListStoryFilesHandler } from "@/server/modules/story-files";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createListStoryFilesHandler(useCases.listStoryFiles, actorResolver);
export const POST = createCreateStoryFileHandler(useCases.createStoryFile, actorResolver);
