import { createDeleteRoleHandler, createGetRoleHandler, createUpdateRoleHandler } from "@/server/modules/access";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createGetRoleHandler(useCases.getRole, actorResolver);
export const PATCH = createUpdateRoleHandler(useCases.updateRole, actorResolver);
export const DELETE = createDeleteRoleHandler(useCases.deleteRole, actorResolver);
