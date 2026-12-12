import { createGetGoogleConnectionHandler } from "@/server/modules/site-settings";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createGetGoogleConnectionHandler(useCases.getGoogleConnection, actorResolver);
