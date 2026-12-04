import { createAddKeyQuestionHandler } from "@/server/modules/story-files";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const POST = createAddKeyQuestionHandler(useCases.addKeyQuestion, actorResolver);
