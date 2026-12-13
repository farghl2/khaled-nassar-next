import { createChangeBreakingHandler } from "@/server/modules/live";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const PATCH = createChangeBreakingHandler(useCases.changeBreaking, actorResolver);
