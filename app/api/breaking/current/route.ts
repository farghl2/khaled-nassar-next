import { createGetCurrentBreakingHandler } from "@/server/modules/live";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createGetCurrentBreakingHandler(useCases.getCurrentBreaking, actorResolver);
