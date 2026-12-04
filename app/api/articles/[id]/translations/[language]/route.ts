import { createSaveWorkingCopyHandler } from "@/server/modules/articles";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const PATCH = createSaveWorkingCopyHandler(useCases.saveWorkingCopy, actorResolver);
