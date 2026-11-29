import { createRegenerateBackupCodesHandler } from "@/server/modules/access";
import { useCases } from "@/server/composition/composition-root";

export const POST = createRegenerateBackupCodesHandler(useCases.regenerateBackupCodes);
