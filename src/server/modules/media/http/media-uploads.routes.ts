import { handleRoute } from "@/server/platform/http/handle-route";
import { jsonOk } from "@/server/platform/http/api-responses";
import type { ActorResolver } from "@/server/platform/permissions/actor-resolver.port";
import { completeUploadRequestSchema, startUploadRequestSchema } from "@/shared/contracts/media.contract";
import type { CompleteUpload } from "../application/complete-upload.use-case";
import type { StartUpload } from "../application/start-upload.use-case";

const NO_STORE = { "Cache-Control": "no-store" };

/** POST /api/media/uploads: validates the upload and returns a presigned PUT URL. */
export function createStartUploadHandler(
  getUseCase: () => StartUpload,
  getActorResolver: () => ActorResolver,
) {
  return async function POST(request: Request): Promise<Response> {
    return handleRoute(async () => {
      const actor = await getActorResolver().resolve(request);
      const body = startUploadRequestSchema.parse(await request.json().catch(() => ({})));
      const started = await getUseCase().execute(actor, body);
      return jsonOk(started, { status: 201, headers: NO_STORE });
    }, request);
  };
}

/** POST /api/media/uploads/[uploadId]/complete: verifies the uploaded object and enqueues processing. */
export function createCompleteUploadHandler(
  getUseCase: () => CompleteUpload,
  getActorResolver: () => ActorResolver,
) {
  return async function POST(
    request: Request,
    context: { params: Promise<{ uploadId: string }> },
  ): Promise<Response> {
    return handleRoute(async () => {
      const actor = await getActorResolver().resolve(request);
      const { uploadId } = await context.params;
      const body = completeUploadRequestSchema.parse(await request.json().catch(() => ({})));
      const media = await getUseCase().execute(actor, uploadId, body);
      return jsonOk(media, { status: 201, headers: NO_STORE });
    }, request);
  };
}
