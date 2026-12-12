import { createRestorePageRevisionHandler } from "@/server/modules/site-settings";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const POST = createRestorePageRevisionHandler(useCases.restorePageRevision, actorResolver);
