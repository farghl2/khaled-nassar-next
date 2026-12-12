import { z } from "zod";
import { jsonOk } from "@/server/platform/http/api-responses";
import { handleRoute } from "@/server/platform/http/handle-route";
import type { Actor } from "@/server/platform/permissions/actor";
import type { ActorResolver } from "@/server/platform/permissions/actor-resolver.port";
import { addRedirectRequestContract, listRedirectsQueryContract, updateRedirectRequestContract } from "@/shared/contracts/redirects.contract";
import type { AddManualRedirect, DeleteRedirect, ListRedirects, UpdateRedirect } from "../application/manual-redirects.use-cases";

/** Redirects API (spec 08 §5): needs SEO settings; writes check the Origin. */

type Resolver = () => ActorResolver;
export type RedirectContext = { params: Promise<{ id: string }> };

const NO_STORE = { "Cache-Control": "no-store" };
const ok = (data: unknown, meta?: Record<string, unknown>, status = 200) => jsonOk(data, { status, headers: NO_STORE, ...(meta ? { meta } : {}) });
const idParams = z.object({ id: z.uuid() });
const readJson = (request: Request): Promise<unknown> => request.json().catch(() => ({}));

function actorRoute<Context>(getResolver: Resolver, run: (actor: Actor, request: Request, context: Context) => Promise<Response>, options: { write: boolean }) {
  return async (request: Request, context: Context): Promise<Response> =>
    handleRoute(async () => run(await getResolver().resolve(request), request, context), options.write ? request : undefined);
}

/** GET /api/redirects */
export function createListRedirectsHandler(getUseCase: () => ListRedirects, getResolver: Resolver) {
  return actorRoute<unknown>(
    getResolver,
    async (actor, request) => {
      const query = listRedirectsQueryContract.parse(Object.fromEntries(new URL(request.url).searchParams));
      const result = await getUseCase().execute(actor, {
        page: query.page,
        pageSize: query.pageSize,
        ...(query.q ? { q: query.q } : {}),
        ...(query.automatic !== undefined ? { automatic: query.automatic } : {}),
      });
      return ok(result.items, result.meta);
    },
    { write: false },
  );
}

/** POST /api/redirects */
export function createAddRedirectHandler(getUseCase: () => AddManualRedirect, getResolver: Resolver) {
  return actorRoute<unknown>(getResolver, async (actor, request) => ok(await getUseCase().execute(actor, addRedirectRequestContract.parse(await readJson(request))), undefined, 201), { write: true });
}

/** PATCH /api/redirects/{id} */
export function createUpdateRedirectHandler(getUseCase: () => UpdateRedirect, getResolver: Resolver) {
  return actorRoute<RedirectContext>(
    getResolver,
    async (actor, request, context) => {
      const { id } = idParams.parse(await context.params);
      return ok(await getUseCase().execute(actor, { id, ...updateRedirectRequestContract.parse(await readJson(request)) }));
    },
    { write: true },
  );
}

/** DELETE /api/redirects/{id} */
export function createDeleteRedirectHandler(getUseCase: () => DeleteRedirect, getResolver: Resolver) {
  return actorRoute<RedirectContext>(
    getResolver,
    async (actor, _request, context) => {
      await getUseCase().execute(actor, idParams.parse(await context.params));
      return new Response(null, { status: 204, headers: NO_STORE });
    },
    { write: true },
  );
}
