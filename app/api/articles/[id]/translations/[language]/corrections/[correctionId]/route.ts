import { createRewordCorrectionHandler } from "@/server/modules/articles";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const PATCH = createRewordCorrectionHandler(useCases.rewordCorrection, actorResolver);
