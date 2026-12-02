import { createMergeTagsHandler } from "@/server/modules/taxonomy";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const POST = createMergeTagsHandler(useCases.mergeTags, actorResolver);
