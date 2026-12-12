import { createAddRedirectHandler, createListRedirectsHandler } from "@/server/modules/redirects";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createListRedirectsHandler(useCases.listRedirects, actorResolver);
export const POST = createAddRedirectHandler(useCases.addManualRedirect, actorResolver);
