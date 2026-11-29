import { createCreateStaffHandler, createListStaffHandler } from "@/server/modules/access";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createListStaffHandler(actorResolver, useCases.listStaff);
export const POST = createCreateStaffHandler(actorResolver, useCases.createStaffMember);
