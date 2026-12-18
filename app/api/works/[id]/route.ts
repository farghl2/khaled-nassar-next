import { createDeleteWorkHandler, createGetWorkHandler, createUpdateWorkHandler } from "@/server/modules/works";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createGetWorkHandler(useCases.getWork, actorResolver);
export const PATCH = createUpdateWorkHandler(useCases.updateWork, actorResolver);
export const DELETE = createDeleteWorkHandler(useCases.deleteWork, actorResolver);
