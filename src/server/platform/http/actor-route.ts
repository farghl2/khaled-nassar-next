import { jsonOk } from "./api-responses";
import { handleRoute } from "./handle-route";
import type { Actor } from "@/server/platform/permissions/actor";
import type { ActorResolver } from "@/server/platform/permissions/actor-resolver.port";

/** Helpers for dashboard routes that act for a signed-in staff member (story files, brief…). */

export const NO_STORE = { "Cache-Control": "no-store" };
export type Resolver = () => ActorResolver;

export async function readJson(request: Request): Promise<unknown> {
  return request.json().catch(() => ({}));
}

export function queryOf(request: Request): Record<string, string> {
  return Object.fromEntries(new URL(request.url).searchParams);
}

/** A JSON route that resolves the actor first. Writes pass `request` to `handleRoute` for the Origin check. */
export function actorRoute<Context>(
  getResolver: Resolver,
  run: (actor: Actor, request: Request, context: Context) => Promise<Response>,
  options: { write: boolean },
) {
  return async (request: Request, context: Context): Promise<Response> =>
    handleRoute(
      async () => run(await getResolver().resolve(request), request, context),
      options.write ? request : undefined,
    );
}

export const ok = (data: unknown, meta?: Record<string, unknown>, status = 200) => jsonOk(data, { status, headers: NO_STORE, ...(meta ? { meta } : {}) });

export const noContent = () => new Response(null, { status: 204, headers: NO_STORE });
