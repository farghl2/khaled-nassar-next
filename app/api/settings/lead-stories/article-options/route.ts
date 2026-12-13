import { createLeadStoryArticleOptionsHandler } from "@/server/modules/live";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createLeadStoryArticleOptionsHandler(useCases.searchLeadStoryArticles, actorResolver);
