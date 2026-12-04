import { createDeleteKeyQuestionHandler, createUpdateKeyQuestionHandler } from "@/server/modules/story-files";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const PATCH = createUpdateKeyQuestionHandler(useCases.updateKeyQuestion, actorResolver);
export const DELETE = createDeleteKeyQuestionHandler(useCases.deleteKeyQuestion, actorResolver);
