import { z } from "zod";
import { jsonOk } from "@/server/platform/http/api-responses";
import { handleRoute } from "@/server/platform/http/handle-route";
import type { Actor } from "@/server/platform/permissions/actor";
import type { ActorResolver } from "@/server/platform/permissions/actor-resolver.port";
import { createPageRequestContract, listPageRevisionsQueryContract, updatePageRequestContract } from "@/shared/contracts/pages.contract";
import type { CreatePage, DeletePage, GetPage, ListPageRevisions, ListPages, PublishPage, RestorePageRevision, UnpublishPage, UpdatePageDraft } from "../application/pages.use-cases";

/** Static pages API (spec 08 §5, permission `sitePages`). Every route needs a full session; writes check the Origin. */

type Resolver = () => ActorResolver;
export type PageContext = { params: Promise<{ id: string }> };
export type PageRevisionContext = { params: Promise<{ id: string; revisionId: string }> };

const NO_STORE = { "Cache-Control": "no-store" };
const ok = (data: unknown, meta?: Record<string, unknown>, status = 200) => jsonOk(data, { headers: NO_STORE, status, ...(meta ? { meta } : {}) });
const readJson = (request: Request): Promise<unknown> => request.json().catch(() => ({}));
const pageParams = z.object({ id: z.uuid() });
const revisionParams = z.object({ id: z.uuid(), revisionId: z.uuid() });
const pageId = async (context: PageContext) => pageParams.parse(await context.params).id;

function actorRoute<Context>(getResolver: Resolver, run: (actor: Actor, request: Request, context: Context) => Promise<Response>, options: { write: boolean }) {
  return async (request: Request, context: Context): Promise<Response> =>
    handleRoute(async () => run(await getResolver().resolve(request), request, context), options.write ? request : undefined);
}

/** GET /api/pages */
export function createListPagesHandler(getUseCase: () => ListPages, getResolver: Resolver) {
  return actorRoute<unknown>(getResolver, async (actor) => ok(await getUseCase().execute(actor)), { write: false });
}

/** POST /api/pages: a custom page, as a draft. */
export function createCreatePageHandler(getUseCase: () => CreatePage, getResolver: Resolver) {
  return actorRoute<unknown>(getResolver, async (actor, request) => ok(await getUseCase().execute(actor, createPageRequestContract.parse(await readJson(request))), undefined, 201), { write: true });
}

/** GET /api/pages/{id} */
export function createGetPageHandler(getUseCase: () => GetPage, getResolver: Resolver) {
  return actorRoute<PageContext>(getResolver, async (actor, _request, context) => ok(await getUseCase().execute(actor, await pageId(context))), { write: false });
}

/** PATCH /api/pages/{id}: the working copy's changed fields. */
export function createUpdatePageHandler(getUseCase: () => UpdatePageDraft, getResolver: Resolver) {
  return actorRoute<PageContext>(
    getResolver,
    async (actor, request, context) => ok(await getUseCase().execute(actor, await pageId(context), updatePageRequestContract.parse(await readJson(request)))),
    { write: true },
  );
}

/** POST /api/pages/{id}/publish */
export function createPublishPageHandler(getUseCase: () => PublishPage, getResolver: Resolver) {
  return actorRoute<PageContext>(getResolver, async (actor, _request, context) => ok(await getUseCase().execute(actor, await pageId(context))), { write: true });
}

/** POST /api/pages/{id}/unpublish */
export function createUnpublishPageHandler(getUseCase: () => UnpublishPage, getResolver: Resolver) {
  return actorRoute<PageContext>(getResolver, async (actor, _request, context) => ok(await getUseCase().execute(actor, await pageId(context))), { write: true });
}

/** DELETE /api/pages/{id} */
export function createDeletePageHandler(getUseCase: () => DeletePage, getResolver: Resolver) {
  return actorRoute<PageContext>(
    getResolver,
    async (actor, _request, context) => {
      await getUseCase().execute(actor, await pageId(context));
      return new Response(null, { status: 204, headers: NO_STORE });
    },
    { write: true },
  );
}

/** GET /api/pages/{id}/revisions */
export function createListPageRevisionsHandler(getUseCase: () => ListPageRevisions, getResolver: Resolver) {
  return actorRoute<PageContext>(
    getResolver,
    async (actor, request, context) => {
      const query = listPageRevisionsQueryContract.parse(Object.fromEntries(new URL(request.url).searchParams));
      const result = await getUseCase().execute(actor, await pageId(context), query);
      return ok(result.items, result.meta);
    },
    { write: false },
  );
}

/** POST /api/pages/{id}/revisions/{revisionId}/restore */
export function createRestorePageRevisionHandler(getUseCase: () => RestorePageRevision, getResolver: Resolver) {
  return actorRoute<PageRevisionContext>(
    getResolver,
    async (actor, _request, context) => {
      const { id, revisionId } = revisionParams.parse(await context.params);
      return ok(await getUseCase().execute(actor, id, revisionId));
    },
    { write: true },
  );
}
