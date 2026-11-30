import { z } from "zod";
import { jsonOk } from "@/server/platform/http/api-responses";
import { handleRoute } from "@/server/platform/http/handle-route";
import type { ActorResolver } from "@/server/platform/permissions/actor-resolver.port";
import { listMediaQuerySchema, updateMediaDetailsRequestSchema } from "@/shared/contracts/media.contract";
import type { CreatePrivateLink } from "../application/create-private-link.use-case";
import type { DeleteMedia } from "../application/delete-media.use-case";
import type { GetMedia } from "../application/get-media.use-case";
import type { ListMedia } from "../application/list-media.use-case";
import type { UpdateMediaDetails } from "../application/update-media-details.use-case";
import { MediaInUseError } from "../domain/media-errors";

const NO_STORE = { "Cache-Control": "no-store" };
const idParamSchema = z.object({ id: z.uuid() });
type IdRouteContext = { params: Promise<{ id: string }> };

/** GET /api/media: lists media library items with optional filters and pagination. */
export function createListMediaHandler(
  getUseCase: () => ListMedia,
  getActorResolver: () => ActorResolver,
) {
  return async function GET(request: Request): Promise<Response> {
    return handleRoute(async () => {
      const actor = await getActorResolver().resolve(request);
      const query = listMediaQuerySchema.parse(Object.fromEntries(new URL(request.url).searchParams));
      const result = await getUseCase().execute(actor, query);
      return jsonOk(result.items, { meta: result.meta, headers: NO_STORE });
    });
  };
}

/** GET /api/media/[id]: returns media details along with where the file is used. */
export function createGetMediaHandler(
  getUseCase: () => GetMedia,
  getActorResolver: () => ActorResolver,
) {
  return async function GET(request: Request, context: IdRouteContext): Promise<Response> {
    return handleRoute(async () => {
      const actor = await getActorResolver().resolve(request);
      const { id } = idParamSchema.parse(await context.params);
      const media = await getUseCase().execute(actor, id);
      return jsonOk(media, { headers: NO_STORE });
    });
  };
}

/** PATCH /api/media/[id]: updates editable metadata fields on a media item. */
export function createUpdateMediaDetailsHandler(
  getUseCase: () => UpdateMediaDetails,
  getActorResolver: () => ActorResolver,
) {
  return async function PATCH(request: Request, context: IdRouteContext): Promise<Response> {
    return handleRoute(async () => {
      const actor = await getActorResolver().resolve(request);
      const { id } = idParamSchema.parse(await context.params);
      const body = updateMediaDetailsRequestSchema.parse(await request.json().catch(() => ({})));
      const updated = await getUseCase().execute(actor, id, body);
      return jsonOk(updated, { headers: NO_STORE });
    }, request);
  };
}

/** DELETE /api/media/[id]: deletes an unused media item and returns 409 with usages if referenced. */
export function createDeleteMediaHandler(
  getUseCase: () => DeleteMedia,
  getActorResolver: () => ActorResolver,
) {
  return async function DELETE(request: Request, context: IdRouteContext): Promise<Response> {
    return handleRoute(async () => {
      const actor = await getActorResolver().resolve(request);
      const { id } = idParamSchema.parse(await context.params);
      try {
        await getUseCase().execute(actor, id);
        return new Response(null, { status: 204, headers: NO_STORE });
      } catch (error: unknown) {
        if (error instanceof MediaInUseError) {
          return Response.json(
            { error: { code: error.code, message: error.message }, meta: { usages: error.usages } },
            { status: 409, headers: NO_STORE },
          );
        }
        throw error;
      }
    }, request);
  };
}

/** GET /api/media/[id]/private-link: returns a short-lived signed GET URL for a private file. */
export function createPrivateLinkHandler(
  getUseCase: () => CreatePrivateLink,
  getActorResolver: () => ActorResolver,
) {
  return async function GET(request: Request, context: IdRouteContext): Promise<Response> {
    return handleRoute(async () => {
      const actor = await getActorResolver().resolve(request);
      const { id } = idParamSchema.parse(await context.params);
      const link = await getUseCase().execute(actor, id);
      return jsonOk(link, { headers: NO_STORE });
    });
  };
}
