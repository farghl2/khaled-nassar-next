import { z } from "zod";
import { jsonOk } from "@/server/platform/http/api-responses";
import { actorRoute, noContent, NO_STORE, ok, queryOf, readJson, type Resolver } from "@/server/platform/http/actor-route";
import { handleRoute } from "@/server/platform/http/handle-route";
import { clientIpOf, readPublicJson } from "@/server/platform/http/public-request";
import {
  bulkProofreadingRequestsContract,
  listProofreadingRequestsQueryContract,
  startSampleUploadRequestContract,
  submitProofreadingRequestContract,
  updateProofreadingRequestContract,
} from "@/shared/contracts/proofreading-requests.contract";
import type {
  BulkUpdateProofreadingRequests,
  DeleteProofreadingRequest,
  GetProofreadingRequest,
  GetSampleDownload,
  ListProofreadingRequests,
  UpdateProofreadingRequest,
} from "../application/proofreading-requests.use-cases";
import type { StartSampleUpload, SubmitProofreadingRequest } from "../application/submit-proofreading-request.use-case";

/** Routes of spec 10 §5 for proofreading requests: two public ones (no session) and the inbox tab's. */

type IdContext = { params: Promise<{ id: string }> };
const idParams = z.object({ id: z.uuid() });
const idOf = async (context: IdContext) => idParams.parse(await context.params);

/** POST /api/public/proofreading-requests/sample-uploads: a presigned upload for the sample (§2.1). */
export function createStartSampleUploadHandler(getUseCase: () => StartSampleUpload) {
  return async (request: Request): Promise<Response> =>
    handleRoute(async () => {
      const body = startSampleUploadRequestContract.parse(await readPublicJson(request));
      return jsonOk(await getUseCase().execute({ ...body, client: { ip: clientIpOf(request) } }), { status: 201, headers: NO_STORE });
    }, request);
}

/** POST /api/public/proofreading-requests: 202 `{ received: true }`, saved or silently dropped (F-R16). */
export function createSubmitProofreadingRequestHandler(getUseCase: () => SubmitProofreadingRequest) {
  return async (request: Request): Promise<Response> =>
    handleRoute(async () => {
      const body = await readPublicJson(request);
      const client = { ip: clientIpOf(request) };
      const useCase = getUseCase();
      await useCase.limit(client);
      const input = submitProofreadingRequestContract.parse(body);
      return jsonOk(await useCase.execute({ ...input, client }), { status: 202, headers: NO_STORE });
    }, request);
}

/** GET /api/proofreading-requests */
export function createListProofreadingRequestsHandler(getUseCase: () => ListProofreadingRequests, getResolver: Resolver) {
  return actorRoute<unknown>(
    getResolver,
    async (actor, request) => {
      const query = listProofreadingRequestsQueryContract.parse(queryOf(request));
      const result = await getUseCase().execute(actor, {
        page: query.page,
        pageSize: query.pageSize,
        ...(query.status ? { status: query.status } : {}),
        ...(query.spam !== undefined ? { spam: query.spam } : {}),
        ...(query.q ? { q: query.q } : {}),
      });
      return ok(result.items, result.meta);
    },
    { write: false },
  );
}

/** GET /api/proofreading-requests/{id} */
export function createGetProofreadingRequestHandler(getUseCase: () => GetProofreadingRequest, getResolver: Resolver) {
  return actorRoute<IdContext>(getResolver, async (actor, _request, context) => ok(await getUseCase().execute(actor, await idOf(context))), { write: false });
}

/** PATCH /api/proofreading-requests/{id} */
export function createUpdateProofreadingRequestHandler(getUseCase: () => UpdateProofreadingRequest, getResolver: Resolver) {
  return actorRoute<IdContext>(
    getResolver,
    async (actor, request, context) => {
      const { id } = await idOf(context);
      const body = updateProofreadingRequestContract.parse(await readJson(request));
      return ok(await getUseCase().execute(actor, { id, ...(body.status ? { status: body.status } : {}), ...(body.replied !== undefined ? { replied: body.replied } : {}) }));
    },
    { write: true },
  );
}

/** DELETE /api/proofreading-requests/{id} */
export function createDeleteProofreadingRequestHandler(getUseCase: () => DeleteProofreadingRequest, getResolver: Resolver) {
  return actorRoute<IdContext>(
    getResolver,
    async (actor, _request, context) => {
      await getUseCase().execute(actor, await idOf(context));
      return noContent();
    },
    { write: true },
  );
}

/** POST /api/proofreading-requests/bulk */
export function createBulkProofreadingRequestsHandler(getUseCase: () => BulkUpdateProofreadingRequests, getResolver: Resolver) {
  return actorRoute<unknown>(getResolver, async (actor, request) => ok(await getUseCase().execute(actor, bulkProofreadingRequestsContract.parse(await readJson(request)))), { write: true });
}

/** POST /api/proofreading-requests/{id}/sample-link: a 5-minute download (logged). */
export function createSampleLinkHandler(getUseCase: () => GetSampleDownload, getResolver: Resolver) {
  return actorRoute<IdContext>(getResolver, async (actor, _request, context) => ok(await getUseCase().execute(actor, await idOf(context))), { write: true });
}
