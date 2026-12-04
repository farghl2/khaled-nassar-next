import { createDuplicateHandler } from "@/server/modules/articles";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const POST = createDuplicateHandler(useCases.duplicateArticle, actorResolver);
