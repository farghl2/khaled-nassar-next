import { createBriefStatusHandler } from "@/server/modules/brief";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const POST = createBriefStatusHandler(useCases.cancelBriefSchedule, actorResolver);
