import { createReorderSectionsHandler } from "@/server/modules/taxonomy";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const PUT = createReorderSectionsHandler(useCases.reorderSections, actorResolver);
