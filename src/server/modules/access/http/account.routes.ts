import { handleRoute } from "@/server/platform/http/handle-route";
import { jsonOk } from "@/server/platform/http/api-responses";
import {
  regenerateBackupCodesRequestContract,
  updateMyPreferencesRequestContract,
} from "@/shared/contracts/auth.contract";
import type { ListMySessions } from "../application/list-my-sessions.use-case";
import type { RegenerateBackupCodes } from "../application/regenerate-backup-codes.use-case";
import type { RevokeOtherSessions } from "../application/revoke-other-sessions.use-case";
import type { RevokeSession } from "../application/revoke-session.use-case";
import type { UpdateMyPreferences } from "../application/update-my-preferences.use-case";
import { readSessionToken } from "./session-cookie";

const NO_STORE = { "Cache-Control": "no-store" };

/** PATCH /api/auth/me: saves the signed-in staff member's dashboard language. */
export function createUpdateMeHandler(getUseCase: () => UpdateMyPreferences) {
  return async function PATCH(request: Request): Promise<Response> {
    return handleRoute(async () => {
      const { dashboardLanguage } = updateMyPreferencesRequestContract.parse(await request.json().catch(() => ({})));
      const actor = await getUseCase().execute({ token: readSessionToken(request), dashboardLanguage });
      return jsonOk(
        {
          id: actor.id,
          name: actor.name,
          email: actor.email,
          role: { key: actor.roleKey, nameAr: actor.roleName.ar, nameEn: actor.roleName.en },
          isOwner: actor.isOwner,
          permissions: [...actor.permissions],
          dashboardLanguage: actor.dashboardLanguage,
        },
        { headers: NO_STORE },
      );
    }, request);
  };
}

/** GET /api/auth/sessions: lists active full sessions for the current staff member. */
export function createListMySessionsHandler(getUseCase: () => ListMySessions) {
  return async function GET(request: Request): Promise<Response> {
    return handleRoute(async () => {
      const sessions = await getUseCase().execute(readSessionToken(request));
      return jsonOk(sessions, { headers: NO_STORE });
    });
  };
}

/** DELETE /api/auth/sessions/[id]: revokes one active session of the current staff member. */
export function createRevokeSessionHandler(getUseCase: () => RevokeSession) {
  return async function DELETE(request: Request, context: { params: Promise<{ id: string }> }): Promise<Response> {
    return handleRoute(async () => {
      const { id } = await context.params;
      await getUseCase().execute({ token: readSessionToken(request), sessionId: id });
      return new Response(null, { status: 204, headers: NO_STORE });
    }, request);
  };
}

/** POST /api/auth/sessions/revoke-others: signs out every other device. */
export function createRevokeOtherSessionsHandler(getUseCase: () => RevokeOtherSessions) {
  return async function POST(request: Request): Promise<Response> {
    return handleRoute(async () => {
      await getUseCase().execute(readSessionToken(request));
      return new Response(null, { status: 204, headers: NO_STORE });
    }, request);
  };
}

/** POST /api/auth/backup-codes: issues 10 fresh backup codes after verifying a TOTP code. */
export function createRegenerateBackupCodesHandler(getUseCase: () => RegenerateBackupCodes) {
  return async function POST(request: Request): Promise<Response> {
    return handleRoute(async () => {
      const { code } = regenerateBackupCodesRequestContract.parse(await request.json().catch(() => ({})));
      const result = await getUseCase().execute({ token: readSessionToken(request), code });
      return jsonOk(result, { headers: NO_STORE });
    }, request);
  };
}
