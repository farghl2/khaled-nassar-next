import { createGetStaffActivityHandler } from "@/server/modules/access";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createGetStaffActivityHandler(actorResolver, useCases.getStaffActivity);
