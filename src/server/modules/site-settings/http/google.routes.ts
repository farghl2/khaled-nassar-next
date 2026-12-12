import { jsonOk } from "@/server/platform/http/api-responses";
import { handleRoute } from "@/server/platform/http/handle-route";
import type { Actor } from "@/server/platform/permissions/actor";
import type { ActorResolver } from "@/server/platform/permissions/actor-resolver.port";
import { saveGoogleKeyRequestContract } from "@/shared/contracts/google-connection.contract";
import type { DeleteGoogleKey, GetGoogleConnection, SaveGoogleKey, TestGoogleConnection } from "../application/google.use-cases";

/**
 * The Google connection API (spec 08 §5, A-SET-02). No response holds the key: only its public facts.
 * Every route needs a full session; writes check the Origin.
 */

type Resolver = () => ActorResolver;
const NO_STORE = { "Cache-Control": "no-store" };
const ok = (data: unknown) => jsonOk(data, { headers: NO_STORE });

function actorRoute(getResolver: Resolver, run: (actor: Actor, request: Request) => Promise<Response>, options: { write: boolean }) {
  return async (request: Request): Promise<Response> => handleRoute(async () => run(await getResolver().resolve(request), request), options.write ? request : undefined);
}

/** GET /api/settings/integrations/google */
export function createGetGoogleConnectionHandler(getUseCase: () => GetGoogleConnection, getResolver: Resolver) {
  return actorRoute(getResolver, async (actor) => ok(await getUseCase().execute(actor)), { write: false });
}

/** PUT /api/settings/integrations/google/key: the key file's text. */
export function createSaveGoogleKeyHandler(getUseCase: () => SaveGoogleKey, getResolver: Resolver) {
  return actorRoute(
    getResolver,
    async (actor, request) => ok(await getUseCase().execute(actor, saveGoogleKeyRequestContract.parse(await request.json().catch(() => ({}))))),
    { write: true },
  );
}

/** DELETE /api/settings/integrations/google/key */
export function createDeleteGoogleKeyHandler(getUseCase: () => DeleteGoogleKey, getResolver: Resolver) {
  return actorRoute(
    getResolver,
    async (actor) => {
      await getUseCase().execute(actor);
      return new Response(null, { status: 204, headers: NO_STORE });
    },
    { write: true },
  );
}

/** POST /api/settings/integrations/google/test */
export function createTestGoogleConnectionHandler(getUseCase: () => TestGoogleConnection, getResolver: Resolver) {
  return actorRoute(getResolver, async (actor) => ok(await getUseCase().execute(actor)), { write: true });
}
