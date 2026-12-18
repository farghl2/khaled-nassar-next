import { createInboxCountsHandler } from "@/server/modules/readers";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createInboxCountsHandler(useCases.getInboxCounts, actorResolver);
