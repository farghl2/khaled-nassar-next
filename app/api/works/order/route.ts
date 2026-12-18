import { createReorderWorksHandler } from "@/server/modules/works";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const PUT = createReorderWorksHandler(useCases.reorderWorks, actorResolver);
