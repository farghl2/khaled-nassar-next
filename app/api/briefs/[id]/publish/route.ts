import { createPublishBriefHandler } from "@/server/modules/brief";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const POST = createPublishBriefHandler(useCases.publishBrief, actorResolver);
