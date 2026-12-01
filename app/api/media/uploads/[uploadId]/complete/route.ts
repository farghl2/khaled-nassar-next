import { createCompleteUploadHandler } from "@/server/modules/media";
import { actorResolver, useCases } from "@/server/composition/composition-root";

/**
 * Without a worker, the file is processed right after this response (`after()`), inside the same
 * function, so give it the longest time Vercel Hobby allows.
 */
export const maxDuration = 60;

export const POST = createCompleteUploadHandler(useCases.completeUpload, actorResolver);
