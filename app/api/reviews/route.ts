import { createCreateReviewHandler, createListReviewsHandler } from "@/server/modules/works";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createListReviewsHandler(useCases.listReviews, actorResolver);
export const POST = createCreateReviewHandler(useCases.createReview, actorResolver);
