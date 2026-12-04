import { createCancelScheduleHandler } from "@/server/modules/articles";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const POST = createCancelScheduleHandler(useCases.cancelSchedule, actorResolver);
