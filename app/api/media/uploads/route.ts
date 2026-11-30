import { createStartUploadHandler } from "@/server/modules/media";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const POST = createStartUploadHandler(useCases.startUpload, actorResolver);
