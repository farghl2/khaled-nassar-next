import { createBreakingArticleOptionsHandler } from "@/server/modules/live";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createBreakingArticleOptionsHandler(useCases.searchBreakingArticles, actorResolver);
