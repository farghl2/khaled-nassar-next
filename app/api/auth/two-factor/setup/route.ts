import { createStartTwoFactorHandler } from "@/server/modules/access";
import { useCases } from "@/server/composition/composition-root";

export const POST = createStartTwoFactorHandler(useCases.startTwoFactorSetup);
