import { createCreateWorkHandler, createListWorksHandler } from "@/server/modules/works";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createListWorksHandler(useCases.listWorks, actorResolver);
export const POST = createCreateWorkHandler(useCases.createWork, actorResolver);
