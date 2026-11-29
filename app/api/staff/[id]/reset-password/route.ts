import { createResetStaffPasswordHandler } from "@/server/modules/access";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const POST = createResetStaffPasswordHandler(actorResolver, useCases.resetStaffPassword);
