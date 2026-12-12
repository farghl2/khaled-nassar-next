import { createDeletePageHandler, createGetPageHandler, createUpdatePageHandler } from "@/server/modules/site-settings";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createGetPageHandler(useCases.getPage, actorResolver);
export const PATCH = createUpdatePageHandler(useCases.updatePageDraft, actorResolver);
export const DELETE = createDeletePageHandler(useCases.deletePage, actorResolver);
