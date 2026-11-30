import {
  createDeleteMediaHandler,
  createGetMediaHandler,
  createUpdateMediaDetailsHandler,
} from "@/server/modules/media";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createGetMediaHandler(useCases.getMedia, actorResolver);
export const PATCH = createUpdateMediaDetailsHandler(useCases.updateMediaDetails, actorResolver);
export const DELETE = createDeleteMediaHandler(useCases.deleteMedia, actorResolver);
