import { createCompleteUploadHandler } from "@/server/modules/media";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const POST = createCompleteUploadHandler(useCases.completeUpload, actorResolver);
