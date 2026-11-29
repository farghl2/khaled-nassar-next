import { createVerifyTwoFactorHandler } from "@/server/modules/access";
import { useCases } from "@/server/composition/composition-root";

export const POST = createVerifyTwoFactorHandler(useCases.verifyTwoFactor);
