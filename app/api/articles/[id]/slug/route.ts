import { createChangeSlugHandler } from "@/server/modules/articles";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const PUT = createChangeSlugHandler(useCases.changeSlug, actorResolver);
