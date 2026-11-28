import { handleRoute } from "@/server/platform/http/handle-route";
import { jsonOk } from "@/server/platform/http/api-responses";
import type { ActorResolver } from "@/server/platform/permissions/actor-resolver.port";
import { currentActorContract, signInRequestContract } from "@/shared/contracts/auth.contract";
import type { SignIn } from "../application/sign-in.use-case";
import type { SignOut } from "../application/sign-out.use-case";
import { clientInfoFrom } from "./client-info-from-request";
import { clearedSessionCookie, readSessionToken, sessionCookie } from "./session-cookie";

const NO_STORE = { "Cache-Control": "no-store" };

/** POST /api/auth/sign-in: checks the password, starts a partial session, says the next step. */
export function createSignInHandler(getSignIn: () => SignIn) {
  return async function POST(request: Request): Promise<Response> {
    return handleRoute(async () => {
      const { email, password } = signInRequestContract.parse(await request.json().catch(() => ({})));
      const { token, next } = await getSignIn().execute({ email, password, client: clientInfoFrom(request) });
      const response = jsonOk({ next }, { headers: NO_STORE });
      response.headers.append("Set-Cookie", sessionCookie(request, token, "partial"));
      return response;
    }, request);
  };
}

/** POST /api/auth/sign-out: ends this device's session and clears the cookie. */
export function createSignOutHandler(getSignOut: () => SignOut) {
  return async function POST(request: Request): Promise<Response> {
    return handleRoute(async () => {
      await getSignOut().execute(readSessionToken(request));
      return new Response(null, { status: 204, headers: { ...NO_STORE, "Set-Cookie": clearedSessionCookie(request) } });
    }, request);
  };
}

/** GET /api/auth/me: the signed-in staff member and their permissions. */
export function createGetMeHandler(getResolver: () => ActorResolver) {
  return async function GET(request: Request): Promise<Response> {
    return handleRoute(async () => {
      const actor = await getResolver().resolve(request);
      const body = currentActorContract.parse({
        id: actor.id,
        name: actor.name,
        email: actor.email,
        role: { key: actor.roleKey, nameAr: actor.roleName.ar, nameEn: actor.roleName.en },
        isOwner: actor.isOwner,
        permissions: [...actor.permissions],
        dashboardLanguage: actor.dashboardLanguage,
      });
      return jsonOk(body, { headers: NO_STORE });
    });
  };
}
