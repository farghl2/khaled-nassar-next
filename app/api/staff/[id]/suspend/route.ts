import { createSuspendStaffHandler } from "@/server/modules/access";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const POST = createSuspendStaffHandler(actorResolver, useCases.suspendStaffMember);
