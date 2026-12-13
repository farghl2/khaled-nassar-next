import { createListBreakingHandler, createShowBreakingHandler } from "@/server/modules/live";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createListBreakingHandler(useCases.listBreakingHistory, actorResolver);
export const POST = createShowBreakingHandler(useCases.showBreaking, actorResolver);
