import QRCode from "qrcode";
import { handleRoute } from "@/server/platform/http/handle-route";
import { jsonOk } from "@/server/platform/http/api-responses";
import {
  changePasswordRequestContract,
  twoFactorConfirmRequestContract,
  twoFactorSetupContract,
  twoFactorVerifyRequestContract,
} from "@/shared/contracts/auth.contract";
import type { ChangePassword } from "../application/change-password.use-case";
import type { ConfirmTwoFactorSetup } from "../application/confirm-two-factor-setup.use-case";
import type { StartTwoFactorSetup } from "../application/start-two-factor-setup.use-case";
import type { VerifyTwoFactor } from "../application/verify-two-factor.use-case";
import { readSessionToken, sessionCookie } from "./session-cookie";

const NO_STORE = { "Cache-Control": "no-store" };

const readJson = (request: Request) => request.json().catch(() => ({}));

/** After 2FA is confirmed or verified, the same token now stands for a full session: give the cookie its full lifetime. */
function withFullSessionCookie(request: Request, response: Response): Response {
  const token = readSessionToken(request);
  if (token) response.headers.append("Set-Cookie", sessionCookie(request, token, "full"));
  return response;
}

/** POST /api/auth/password: first sign-in (required) or from My account (with the current password). */
export function createChangePasswordHandler(getChangePassword: () => ChangePassword) {
  return async function POST(request: Request): Promise<Response> {
    return handleRoute(async () => {
      const body = changePasswordRequestContract.parse(await readJson(request));
      const result = await getChangePassword().execute({ token: readSessionToken(request), ...body });
      return jsonOk(result, { headers: NO_STORE });
    }, request);
  };
}

/** POST /api/auth/two-factor/setup: a new secret for the authenticator app, with its QR code. */
export function createStartTwoFactorHandler(getStart: () => StartTwoFactorSetup) {
  return async function POST(request: Request): Promise<Response> {
    return handleRoute(async () => {
      const { secret, otpauthUrl } = await getStart().execute({ token: readSessionToken(request) });
      const qrSvg = await QRCode.toString(otpauthUrl, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
      return jsonOk(twoFactorSetupContract.parse({ otpauthUrl, qrSvg, secret }), { headers: NO_STORE });
    }, request);
  };
}

/** POST /api/auth/two-factor/confirm: turns 2FA on and returns the backup codes, once. */
export function createConfirmTwoFactorHandler(getConfirm: () => ConfirmTwoFactorSetup) {
  return async function POST(request: Request): Promise<Response> {
    return handleRoute(async () => {
      const { code } = twoFactorConfirmRequestContract.parse(await readJson(request));
      const result = await getConfirm().execute({ token: readSessionToken(request), code });
      return withFullSessionCookie(request, jsonOk(result, { headers: NO_STORE }));
    }, request);
  };
}

/** POST /api/auth/two-factor/verify: a code or a backup code finishes signing in. */
export function createVerifyTwoFactorHandler(getVerify: () => VerifyTwoFactor) {
  return async function POST(request: Request): Promise<Response> {
    return handleRoute(async () => {
      const body = twoFactorVerifyRequestContract.parse(await readJson(request));
      const result = await getVerify().execute({ token: readSessionToken(request), ...body });
      return withFullSessionCookie(request, jsonOk(result, { headers: NO_STORE }));
    }, request);
  };
}
