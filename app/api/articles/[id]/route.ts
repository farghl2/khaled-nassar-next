import { createGetArticleHandler, createUpdateArticleSettingsHandler } from "@/server/modules/articles";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createGetArticleHandler(useCases.getArticleForEditing, actorResolver);
export const PATCH = createUpdateArticleSettingsHandler(useCases.updateArticleSettings, actorResolver);
