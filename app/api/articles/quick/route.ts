import { createQuickPublishHandler } from "@/server/modules/articles";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const POST = createQuickPublishHandler(useCases.quickPublish, actorResolver);
