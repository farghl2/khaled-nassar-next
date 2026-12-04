import { createListChecklistQuestionsHandler, createReplaceChecklistHandler } from "@/server/modules/articles";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createListChecklistQuestionsHandler(useCases.listChecklistQuestions, actorResolver);
export const PUT = createReplaceChecklistHandler(useCases.replaceChecklistQuestions, actorResolver);
