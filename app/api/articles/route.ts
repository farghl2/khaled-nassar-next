import { createCreateArticleHandler, createListArticlesHandler } from "@/server/modules/articles";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createListArticlesHandler(useCases.listArticles, actorResolver);
export const POST = createCreateArticleHandler(useCases.createArticle, actorResolver);
