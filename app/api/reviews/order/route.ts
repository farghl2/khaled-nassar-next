import { createReorderReviewsHandler } from "@/server/modules/works";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const PUT = createReorderReviewsHandler(useCases.reorderReviews, actorResolver);
