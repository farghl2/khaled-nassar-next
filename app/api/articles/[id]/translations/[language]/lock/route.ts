import { createEditLockHandlers } from "@/server/modules/articles";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const { POST, DELETE } = createEditLockHandlers(useCases.holdEditLock, useCases.releaseEditLock, actorResolver);
