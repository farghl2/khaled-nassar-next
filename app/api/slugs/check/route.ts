import { createCheckSlugHandler } from "@/server/modules/taxonomy";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createCheckSlugHandler(useCases.checkSlug, actorResolver);
