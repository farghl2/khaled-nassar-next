import { createRevokeSessionHandler } from "@/server/modules/access";
import { useCases } from "@/server/composition/composition-root";

export const DELETE = createRevokeSessionHandler(useCases.revokeSession);
