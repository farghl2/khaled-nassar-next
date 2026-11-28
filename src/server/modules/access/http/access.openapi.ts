import { openApiRegistry } from "@/server/platform/openapi/openapi-registry";
import { currentActorResponseContract, signInRequestContract, signInResponseContract } from "@/shared/contracts/auth.contract";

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
