import { createConfirmTwoFactorHandler } from "@/server/modules/access";
import { useCases } from "@/server/composition/composition-root";

export const POST = createConfirmTwoFactorHandler(useCases.confirmTwoFactorSetup);
