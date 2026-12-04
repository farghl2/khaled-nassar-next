import { createAddTranslationHandler } from "@/server/modules/articles";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const POST = createAddTranslationHandler(useCases.addTranslation, actorResolver);
