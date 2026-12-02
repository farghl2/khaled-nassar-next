import { createUnpublishHandler } from "@/server/modules/articles";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const POST = createUnpublishHandler(useCases.unpublishTranslation, actorResolver);
