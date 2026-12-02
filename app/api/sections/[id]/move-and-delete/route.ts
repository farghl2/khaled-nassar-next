import { createMoveAndDeleteSectionHandler } from "@/server/modules/taxonomy";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const POST = createMoveAndDeleteSectionHandler(useCases.moveArticlesAndDeleteSection, actorResolver);
