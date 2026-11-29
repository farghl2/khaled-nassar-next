import { createListPermissionsHandler } from "@/server/modules/access";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createListPermissionsHandler(useCases.listPermissions, actorResolver);
