import { createGetMeHandler, createUpdateMeHandler } from "@/server/modules/access";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createGetMeHandler(actorResolver);
export const PATCH = createUpdateMeHandler(useCases.updateMyPreferences);
