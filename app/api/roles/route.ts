import { createCreateRoleHandler, createListRolesHandler } from "@/server/modules/access";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createListRolesHandler(useCases.listRoles, actorResolver);
export const POST = createCreateRoleHandler(useCases.createRole, actorResolver);
