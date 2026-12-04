import { createMarkUpToDateHandler } from "@/server/modules/articles";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const POST = createMarkUpToDateHandler(useCases.markTranslationUpToDate, actorResolver);
