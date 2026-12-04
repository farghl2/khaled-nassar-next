import { createListRevisionsHandler, createSaveVersionHandler } from "@/server/modules/articles";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createListRevisionsHandler(useCases.listRevisions, actorResolver);
export const POST = createSaveVersionHandler(useCases.saveVersion, actorResolver);
