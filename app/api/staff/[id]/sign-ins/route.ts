import { createGetStaffSignInsHandler } from "@/server/modules/access";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createGetStaffSignInsHandler(actorResolver, useCases.getStaffSignIns);
