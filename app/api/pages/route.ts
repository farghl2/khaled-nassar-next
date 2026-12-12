import { createCreatePageHandler, createListPagesHandler } from "@/server/modules/site-settings";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createListPagesHandler(useCases.listPages, actorResolver);
export const POST = createCreatePageHandler(useCases.createPage, actorResolver);
