import { createListStaffRolesHandler } from "@/server/modules/access";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createListStaffRolesHandler(actorResolver, useCases.listStaffRoles);
