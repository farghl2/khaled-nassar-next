import { createSubmitHandler } from "@/server/modules/articles";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const POST = createSubmitHandler(useCases.submitForReview, actorResolver);
