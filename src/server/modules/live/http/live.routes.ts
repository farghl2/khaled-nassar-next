import { NotFoundError } from "@/server/platform/errors/application-errors";
import { jsonOk } from "@/server/platform/http/api-responses";
import { actorRoute, noContent, ok, queryOf, readJson, type Resolver } from "@/server/platform/http/actor-route";
import { handleRoute } from "@/server/platform/http/handle-route";
import {
  editLiveUpdateRequestContract,
  endLiveRequestContract,
  listLiveQueryContract,
  liveConsoleQueryContract,
  liveParamsContract,
  liveUpdateParamsContract,
  postLiveUpdateRequestContract,
  publicLiveParamsContract,
  publicLiveQueryContract,
  publicLiveUpdatesQueryContract,
  startLiveRequestContract,
  updateLiveRequestContract,
} from "@/shared/contracts/live.contract";
import type { EndLiveCoverage, StartLiveCoverage, UpdateLiveCoverage } from "../application/live-coverage.use-cases";
import type { GetLiveCoverage, GetPublicLiveCoverage, ListLiveCoverages } from "../application/live-reads.use-cases";
import type { DeleteLiveUpdate, EditLiveUpdate, PostLiveUpdate } from "../application/live-updates.use-cases";

/** Live coverage API (spec 06 §5). Dashboard routes need a full session and `live`; writes check the Origin. */

export type LiveContext = { params: Promise<{ id: string }> };
export type LiveUpdateContext = { params: Promise<{ id: string; updateId: string }> };
export type PublicLiveContext = { params: Promise<{ slug: string }> };

const idOf = async (context: LiveContext) => liveParamsContract.parse(await context.params).id;

/**
 * The live page polls every 20 seconds; the CDN answers for 10 seconds and may serve 20 more while it refreshes,
 * so function calls stay flat however many read (spec 06 §2.8). An ended coverage no longer changes.
 */
export const PUBLIC_LIVE_CACHE = "public, s-maxage=10, stale-while-revalidate=20";
export const PUBLIC_ENDED_LIVE_CACHE = "public, s-maxage=3600";
export const PUBLIC_OLDER_UPDATES_CACHE = "public, s-maxage=60";

/** GET /api/live: coverages, newest first. */
export function createListLiveHandler(getUseCase: () => ListLiveCoverages, getResolver: Resolver) {
  return actorRoute<unknown>(
    getResolver,
    async (actor, request) => {
      const result = await getUseCase().execute(actor, listLiveQueryContract.parse(queryOf(request)));
      return ok(result.items, result.meta);
    },
    { write: false },
  );
}

/** POST /api/live: "Start live coverage"; 409 LIVE_SLUG_TAKEN with `meta.suggestion`. */
export function createStartLiveHandler(getUseCase: () => StartLiveCoverage, getResolver: Resolver) {
  return actorRoute<unknown>(getResolver, async (actor, request) => ok(await getUseCase().execute(actor, startLiveRequestContract.parse(await readJson(request))), undefined, 201), { write: true });
}

/** GET /api/live/{id}?before=: the console, updates newest first, 50 at a time. */
export function createGetLiveHandler(getUseCase: () => GetLiveCoverage, getResolver: Resolver) {
  return actorRoute<LiveContext>(
    getResolver,
    async (actor, request, context) => {
      const { before } = liveConsoleQueryContract.parse(queryOf(request));
      const { hasOlder, ...view } = await getUseCase().execute(actor, { id: await idOf(context), ...(before ? { before } : {}) });
      return ok({ ...view, hasOlder }, { hasOlder });
    },
    { write: false },
  );
}

/** PATCH /api/live/{id}: title and/or pinned summary. */
export function createUpdateLiveHandler(getUseCase: () => UpdateLiveCoverage, getResolver: Resolver) {
  return actorRoute<LiveContext>(
    getResolver,
    async (actor, request, context) => ok(await getUseCase().execute(actor, { id: await idOf(context), ...updateLiveRequestContract.parse(await readJson(request)) })),
    { write: true },
  );
}

/** POST /api/live/{id}/end: ends it; hides a banner pointing here unless `hideBanner: false`. */
export function createEndLiveHandler(getUseCase: () => EndLiveCoverage, getResolver: Resolver) {
  return actorRoute<LiveContext>(
    getResolver,
    async (actor, request, context) => {
      const body = endLiveRequestContract.parse((await readJson(request)) ?? {});
      return ok(await getUseCase().execute(actor, { id: await idOf(context), ...(body.hideBanner !== undefined ? { hideBanner: body.hideBanner } : {}) }));
    },
    { write: true },
  );
}

/** POST /api/live/{id}/updates: 201 for a new update, 200 when the same `clientId` was already posted. */
export function createPostLiveUpdateHandler(getUseCase: () => PostLiveUpdate, getResolver: Resolver) {
  return actorRoute<LiveContext>(
    getResolver,
    async (actor, request, context) => {
      const body = postLiveUpdateRequestContract.parse(await readJson(request));
      const { update, created } = await getUseCase().execute(actor, { coverageId: await idOf(context), ...body });
      return ok(update, undefined, created ? 201 : 200);
    },
    { write: true },
  );
}

/** PATCH /api/live/{id}/updates/{updateId}: text, photo (or `null`) and the key mark. */
export function createEditLiveUpdateHandler(getUseCase: () => EditLiveUpdate, getResolver: Resolver) {
  return actorRoute<LiveUpdateContext>(
    getResolver,
    async (actor, request, context) => {
      const { id, updateId } = liveUpdateParamsContract.parse(await context.params);
      return ok(await getUseCase().execute(actor, { coverageId: id, updateId, ...editLiveUpdateRequestContract.parse(await readJson(request)) }));
    },
    { write: true },
  );
}

/** DELETE /api/live/{id}/updates/{updateId}: 204. */
export function createDeleteLiveUpdateHandler(getUseCase: () => DeleteLiveUpdate, getResolver: Resolver) {
  return actorRoute<LiveUpdateContext>(
    getResolver,
    async (actor, _request, context) => {
      const { id, updateId } = liveUpdateParamsContract.parse(await context.params);
      await getUseCase().execute(actor, { coverageId: id, updateId });
      return noContent();
    },
    { write: true },
  );
}

class PublicLiveNotFoundError extends NotFoundError {
  constructor() {
    super("LIVE_NOT_FOUND", "This live coverage doesn't exist in this language");
  }
}

/**
 * GET /api/public/live/{slug}?language=ar: no session. The latest 50 updates with `ETag: "{version}"`; a matching
 * `If-None-Match` answers 304 with no body. Unknown slug or another language: 404 (spec 06 §5).
 */
export function createPublicLiveHandler(getUseCase: () => GetPublicLiveCoverage) {
  return async function GET(request: Request, context: PublicLiveContext): Promise<Response> {
    return handleRoute(async () => {
      const { slug } = publicLiveParamsContract.parse(await context.params);
      const { language } = publicLiveQueryContract.parse(queryOf(request));
      const result = await getUseCase().execute({ slug, language });
      if (!result || !("live" in result)) throw new PublicLiveNotFoundError();
      const { live } = result;
      const etag = `"${live.version}"`;
      const headers = { "Cache-Control": live.status === "live" ? PUBLIC_LIVE_CACHE : PUBLIC_ENDED_LIVE_CACHE, ETag: etag };
      if (request.headers.get("if-none-match") === etag) return new Response(null, { status: 304, headers });
      return jsonOk(live, { headers });
    });
  };
}

/** GET /api/public/live/{slug}/updates?language=ar&before=&limit=: older updates for "See more". */
export function createPublicLiveUpdatesHandler(getUseCase: () => GetPublicLiveCoverage) {
  return async function GET(request: Request, context: PublicLiveContext): Promise<Response> {
    return handleRoute(async () => {
      const { slug } = publicLiveParamsContract.parse(await context.params);
      const query = publicLiveUpdatesQueryContract.parse(queryOf(request));
      const result = await getUseCase().execute({ slug, language: query.language, before: query.before, limit: query.limit });
      if (!result || !("live" in result)) throw new PublicLiveNotFoundError();
      return jsonOk({ updates: result.live.updates, hasOlder: result.live.hasOlder }, { headers: { "Cache-Control": PUBLIC_OLDER_UPDATES_CACHE } });
    });
  };
}
