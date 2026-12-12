import { createDeleteRedirectHandler, createUpdateRedirectHandler } from "@/server/modules/redirects";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const PATCH = createUpdateRedirectHandler(useCases.updateRedirect, actorResolver);
export const DELETE = createDeleteRedirectHandler(useCases.deleteRedirect, actorResolver);
