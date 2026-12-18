import { createDeleteLiveUpdateHandler, createEditLiveUpdateHandler } from "@/server/modules/live";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const PATCH = createEditLiveUpdateHandler(useCases.editLiveUpdate, actorResolver);
export const DELETE = createDeleteLiveUpdateHandler(useCases.deleteLiveUpdate, actorResolver);
