import { createPublishChangesHandler } from "@/server/modules/articles";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const POST = createPublishChangesHandler(useCases.publishChanges, actorResolver);
