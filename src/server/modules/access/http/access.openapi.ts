import { openApiRegistry } from "@/server/platform/openapi/openapi-registry";
import {
  backupCodesResponseContract,
  changePasswordRequestContract,
  currentActorResponseContract,
  signInRequestContract,
  signInResponseContract,
  twoFactorConfirmRequestContract,
  twoFactorSetupResponseContract,
  twoFactorVerifyRequestContract,
} from "@/shared/contracts/auth.contract";

const error = (description: string) => ({ description });

openApiRegistry.registerPath({
  method: "post",
  path: "/api/auth/sign-in",
  summary: "Check email and password and start signing in",
  tags: ["auth"],
  request: { body: { content: { "application/json": { schema: signInRequestContract } } } },
  responses: {
    200: { description: "Password accepted; a partial session cookie is set", content: { "application/json": { schema: signInResponseContract } } },
    401: error("INVALID_CREDENTIALS"),
    403: error("ACCOUNT_NOT_ACTIVE or BAD_ORIGIN"),
    422: error("VALIDATION_FAILED"),
    423: error("ACCOUNT_LOCKED, with Retry-After"),
    429: error("RATE_LIMITED, with Retry-After"),
  },
});

openApiRegistry.registerPath({
  method: "post",
  path: "/api/auth/sign-out",
  summary: "End this device's session",
  tags: ["auth"],
  responses: { 204: { description: "Signed out; the cookie is cleared" }, 403: error("BAD_ORIGIN") },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/auth/me",
  summary: "The signed-in staff member and their permissions",
  tags: ["auth"],
  responses: {
    200: { description: "Signed in", content: { "application/json": { schema: currentActorResponseContract } } },
    401: error("UNAUTHENTICATED"),
    403: error("SIGN_IN_NOT_FINISHED"),
  },
});

openApiRegistry.registerPath({
  method: "post",
  path: "/api/auth/password",
  summary: "Choose a new password (first sign-in, or with the current password)",
  tags: ["auth"],
  request: { body: { content: { "application/json": { schema: changePasswordRequestContract } } } },
  responses: {
    200: { description: "Password changed; other devices signed out", content: { "application/json": { schema: signInResponseContract } } },
    401: error("UNAUTHENTICATED or INVALID_CREDENTIALS (wrong current password)"),
    409: error("WRONG_SIGN_IN_STEP"),
    422: error("WEAK_PASSWORD or VALIDATION_FAILED"),
  },
});

openApiRegistry.registerPath({
  method: "post",
  path: "/api/auth/two-factor/setup",
  summary: "Start two-step verification: secret, app link and QR code",
  tags: ["auth"],
  responses: {
    200: { description: "Secret pending until confirmed", content: { "application/json": { schema: twoFactorSetupResponseContract } } },
    401: error("UNAUTHENTICATED"),
    409: error("WRONG_SIGN_IN_STEP"),
  },
});

openApiRegistry.registerPath({
  method: "post",
  path: "/api/auth/two-factor/confirm",
  summary: "Confirm two-step verification with a code; returns backup codes once",
  tags: ["auth"],
  request: { body: { content: { "application/json": { schema: twoFactorConfirmRequestContract } } } },
  responses: {
    200: { description: "2FA on; a sign-in in progress is finished", content: { "application/json": { schema: backupCodesResponseContract } } },
    401: error("UNAUTHENTICATED or TOO_MANY_CODES"),
    409: error("WRONG_SIGN_IN_STEP"),
    422: error("INVALID_TWO_FACTOR_CODE"),
  },
});

openApiRegistry.registerPath({
  method: "post",
  path: "/api/auth/two-factor/verify",
  summary: "Finish signing in with a code or a backup code",
  tags: ["auth"],
  request: { body: { content: { "application/json": { schema: twoFactorVerifyRequestContract } } } },
  responses: {
    200: { description: "Signed in; the cookie now lasts 30 days", content: { "application/json": { schema: signInResponseContract } } },
    401: error("UNAUTHENTICATED or TOO_MANY_CODES"),
    409: error("WRONG_SIGN_IN_STEP"),
    422: error("INVALID_TWO_FACTOR_CODE"),
  },
});
