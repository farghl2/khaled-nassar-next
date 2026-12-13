import { createBriefArticleOptionsHandler } from "@/server/modules/brief";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createBriefArticleOptionsHandler(useCases.searchBriefArticles, actorResolver);
