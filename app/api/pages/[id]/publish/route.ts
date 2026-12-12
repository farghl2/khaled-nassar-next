import { createPublishPageHandler } from "@/server/modules/site-settings";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const POST = createPublishPageHandler(useCases.publishPage, actorResolver);
