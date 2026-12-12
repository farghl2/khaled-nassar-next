import { createGetSettingsHistoryEntryHandler } from "@/server/modules/site-settings";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createGetSettingsHistoryEntryHandler(useCases.getSettingsHistoryEntry, actorResolver);
