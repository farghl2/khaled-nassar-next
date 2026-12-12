import { createGetSiteStatusHandler } from "@/server/modules/site-settings";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createGetSiteStatusHandler(useCases.getSiteStatus, actorResolver);
