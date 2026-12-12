import { createGetSitemapStatusHandler } from "@/server/modules/site-settings";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createGetSitemapStatusHandler(useCases.getSitemapStatus, actorResolver);
