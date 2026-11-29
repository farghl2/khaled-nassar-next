import { createRevokeOtherSessionsHandler } from "@/server/modules/access";
import { useCases } from "@/server/composition/composition-root";

export const POST = createRevokeOtherSessionsHandler(useCases.revokeOtherSessions);
