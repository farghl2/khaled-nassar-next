import { createWithdrawHandler } from "@/server/modules/articles";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const POST = createWithdrawHandler(useCases.withdrawFromReview, actorResolver);
