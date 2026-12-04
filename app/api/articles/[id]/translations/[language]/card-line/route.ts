import { createCardLineHandler } from "@/server/modules/articles";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const PUT = createCardLineHandler(useCases.setCardLine, actorResolver);
