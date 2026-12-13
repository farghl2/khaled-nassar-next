import { createCreateBriefHandler, createListBriefsHandler } from "@/server/modules/brief";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createListBriefsHandler(useCases.listBriefs, actorResolver);
export const POST = createCreateBriefHandler(useCases.createBrief, actorResolver);
