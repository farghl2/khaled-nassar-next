import { createDeleteGoogleKeyHandler, createSaveGoogleKeyHandler } from "@/server/modules/site-settings";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const PUT = createSaveGoogleKeyHandler(useCases.saveGoogleKey, actorResolver);
export const DELETE = createDeleteGoogleKeyHandler(useCases.deleteGoogleKey, actorResolver);
