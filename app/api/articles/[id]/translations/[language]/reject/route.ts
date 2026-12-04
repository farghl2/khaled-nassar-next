import { createRejectHandler } from "@/server/modules/articles";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const POST = createRejectHandler(useCases.rejectTranslation, actorResolver);
