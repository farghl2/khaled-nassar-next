import { createReorderKeyQuestionsHandler } from "@/server/modules/story-files";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const PUT = createReorderKeyQuestionsHandler(useCases.reorderKeyQuestions, actorResolver);
