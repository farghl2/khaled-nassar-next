import { createDeleteReviewHandler, createGetReviewHandler, createUpdateReviewHandler } from "@/server/modules/works";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createGetReviewHandler(useCases.getReview, actorResolver);
export const PATCH = createUpdateReviewHandler(useCases.updateReview, actorResolver);
export const DELETE = createDeleteReviewHandler(useCases.deleteReview, actorResolver);
