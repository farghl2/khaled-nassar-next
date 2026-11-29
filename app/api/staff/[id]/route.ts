import { createGetStaffHandler, createRemoveStaffHandler, createUpdateStaffHandler } from "@/server/modules/access";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createGetStaffHandler(actorResolver, useCases.getStaffMember);
export const PATCH = createUpdateStaffHandler(actorResolver, useCases.updateStaffMember);
export const DELETE = createRemoveStaffHandler(actorResolver, useCases.removeStaffMember);
