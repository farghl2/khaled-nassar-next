import { createHideBreakingHandler } from "@/server/modules/live";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const POST = createHideBreakingHandler(useCases.hideBreaking, actorResolver);
