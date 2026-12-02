import { createScheduleHandler } from "@/server/modules/articles";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const POST = createScheduleHandler(useCases.scheduleTranslation, actorResolver);
