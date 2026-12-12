import { createListSettingsGroupsHandler } from "@/server/modules/site-settings";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createListSettingsGroupsHandler(useCases.listSettingsGroups, actorResolver);
