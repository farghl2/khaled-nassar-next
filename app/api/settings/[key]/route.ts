import { createGetSettingsGroupHandler, createSaveSettingsGroupHandler } from "@/server/modules/site-settings";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createGetSettingsGroupHandler(useCases.getSettingsGroup, actorResolver);
export const PUT = createSaveSettingsGroupHandler(useCases.saveSettingsGroup, actorResolver);
