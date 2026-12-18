import { createReviewDisplayHandler } from "@/server/modules/works";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const PATCH = createReviewDisplayHandler(useCases.setReviewDisplay, actorResolver);
