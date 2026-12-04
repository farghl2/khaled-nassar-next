import { createSuggestTagsHandler } from "@/server/modules/taxonomy";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createSuggestTagsHandler(useCases.suggestTags, actorResolver);
