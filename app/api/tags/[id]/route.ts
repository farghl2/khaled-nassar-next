import { createDeleteTagHandler, createGetTagHandler, createUpdateTagHandler } from "@/server/modules/taxonomy";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createGetTagHandler(useCases.getTag, actorResolver);
export const PATCH = createUpdateTagHandler(useCases.updateTag, actorResolver);
export const DELETE = createDeleteTagHandler(useCases.deleteTag, actorResolver);
