import { createSampleLinkHandler } from "@/server/modules/works";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const POST = createSampleLinkHandler(useCases.getSampleDownload, actorResolver);
