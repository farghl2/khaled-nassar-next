import { createRestoreRevisionHandler } from "@/server/modules/articles";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const POST = createRestoreRevisionHandler(useCases.restoreRevision, actorResolver);
