import { createStartSampleUploadHandler } from "@/server/modules/works";
import { useCases } from "@/server/composition/composition-root";

/** The request form's sample upload (spec 10 §2.1). */
export const POST = createStartSampleUploadHandler(useCases.startSampleUpload);
