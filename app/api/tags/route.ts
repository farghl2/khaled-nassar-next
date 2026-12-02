import { createCreateTagHandler, createListTagsHandler } from "@/server/modules/taxonomy";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createListTagsHandler(useCases.listTags, actorResolver);
export const POST = createCreateTagHandler(useCases.createTag, actorResolver);
