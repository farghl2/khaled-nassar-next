import { createRestoreSettingsChangeHandler } from "@/server/modules/site-settings";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const POST = createRestoreSettingsChangeHandler(useCases.restoreSettingsChange, actorResolver);
