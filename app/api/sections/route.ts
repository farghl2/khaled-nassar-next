import { createCreateSectionHandler, createListSectionsHandler } from "@/server/modules/taxonomy";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createListSectionsHandler(useCases.listSections, actorResolver);
export const POST = createCreateSectionHandler(useCases.createSection, actorResolver);
