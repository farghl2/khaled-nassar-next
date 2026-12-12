import { createUnpublishPageHandler } from "@/server/modules/site-settings";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const POST = createUnpublishPageHandler(useCases.unpublishPage, actorResolver);
