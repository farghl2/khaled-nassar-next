import { createListSettingsHistoryHandler } from "@/server/modules/site-settings";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createListSettingsHistoryHandler(useCases.listSettingsHistory, actorResolver);
