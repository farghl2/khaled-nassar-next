import { createResetStaffTwoFactorHandler } from "@/server/modules/access";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const POST = createResetStaffTwoFactorHandler(actorResolver, useCases.resetStaffTwoFactor);
