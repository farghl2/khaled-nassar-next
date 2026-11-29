import { createReactivateStaffHandler } from "@/server/modules/access";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const POST = createReactivateStaffHandler(actorResolver, useCases.reactivateStaffMember);
