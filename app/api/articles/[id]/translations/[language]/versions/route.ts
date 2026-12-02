import { createSaveVersionHandler } from "@/server/modules/articles";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const POST = createSaveVersionHandler(useCases.saveVersion, actorResolver);
