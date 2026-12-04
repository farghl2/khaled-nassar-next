import { createCheckSlugHandler } from "@/server/modules/articles";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createCheckSlugHandler(useCases.checkArticleSlug, actorResolver);
