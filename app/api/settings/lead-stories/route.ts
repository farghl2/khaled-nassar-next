import { createListLeadStoriesHandler } from "@/server/modules/site-settings";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createListLeadStoriesHandler(useCases.listLeadStories, actorResolver);
