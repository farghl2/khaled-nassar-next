import { createDeleteSectionHandler, createGetSectionHandler, createUpdateSectionHandler } from "@/server/modules/taxonomy";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createGetSectionHandler(useCases.getSection, actorResolver);
export const PATCH = createUpdateSectionHandler(useCases.updateSection, actorResolver);
export const DELETE = createDeleteSectionHandler(useCases.deleteSection, actorResolver);
