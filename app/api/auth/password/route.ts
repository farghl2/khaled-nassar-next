import { createChangePasswordHandler } from "@/server/modules/access";
import { useCases } from "@/server/composition/composition-root";

export const POST = createChangePasswordHandler(useCases.changePassword);
