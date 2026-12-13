import { createScheduleBriefHandler } from "@/server/modules/brief";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const POST = createScheduleBriefHandler(useCases.scheduleBrief, actorResolver);
