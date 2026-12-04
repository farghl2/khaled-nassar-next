import { createPublishHandler } from "@/server/modules/articles";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const POST = createPublishHandler(useCases.publishTranslation, actorResolver);
