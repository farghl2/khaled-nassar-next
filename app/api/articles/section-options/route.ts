import { createSectionOptionsHandler } from "@/server/modules/articles";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createSectionOptionsHandler(useCases.listSectionOptions, actorResolver);
