import { z } from "zod";
import { openApiRegistry } from "@/server/platform/openapi/openapi-registry";
import {
  backupCodesResponseContract,
  changePasswordRequestContract,
  currentActorResponseContract,
  mySessionsResponseContract,
  regenerateBackupCodesRequestContract,
  signInRequestContract,
  signInResponseContract,
  twoFactorConfirmRequestContract,
  twoFactorSetupResponseContract,
  twoFactorVerifyRequestContract,
  updateMyPreferencesRequestContract,
} from "@/shared/contracts/auth.contract";
import {
  createRoleRequestContract,
  permissionsCatalogResponseContract,
  roleResponseContract,
  rolesListResponseContract,
  updateRoleRequestContract,
} from "@/shared/contracts/roles.contract";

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
  method: "get",
  path: "/api/permissions",
  summary: "List the grouped permission catalog",
  tags: ["roles"],
  responses: {
    200: { description: "Grouped permission catalog", content: { "application/json": { schema: permissionsCatalogResponseContract } } },
    401: error("UNAUTHENTICATED"),
    403: error("PERMISSION_DENIED or SIGN_IN_NOT_FINISHED"),
  },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/roles",
  summary: "List all roles with member counts",
  tags: ["roles"],
  responses: {
    200: { description: "All roles", content: { "application/json": { schema: rolesListResponseContract } } },
    401: error("UNAUTHENTICATED"),
    403: error("PERMISSION_DENIED or SIGN_IN_NOT_FINISHED"),
  },
});

openApiRegistry.registerPath({
  method: "post",
  path: "/api/roles",
  summary: "Create a custom role (empty or copied from a non-owner role)",
  tags: ["roles"],
  request: { body: { content: { "application/json": { schema: createRoleRequestContract } } } },
  responses: {
    201: { description: "Role created", content: { "application/json": { schema: roleResponseContract } } },
    401: error("UNAUTHENTICATED"),
    403: error("PERMISSION_DENIED or SIGN_IN_NOT_FINISHED or BAD_ORIGIN"),
    404: error("ROLE_NOT_FOUND"),
    409: error("OWNER_PROTECTED"),
    422: error("VALIDATION_FAILED"),
  },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/roles/{id}",
  summary: "Get one role with its member count",
  tags: ["roles"],
  request: { params: z.object({ id: z.uuid() }) },
  responses: {
    200: { description: "Role details", content: { "application/json": { schema: roleResponseContract } } },
    401: error("UNAUTHENTICATED"),
    403: error("PERMISSION_DENIED or SIGN_IN_NOT_FINISHED"),
    404: error("ROLE_NOT_FOUND"),
  },
});

openApiRegistry.registerPath({
  method: "patch",
  path: "/api/roles/{id}",
  summary: "Update a non-owner role's names, descriptions, or permissions",
  tags: ["roles"],
  request: {
    params: z.object({ id: z.uuid() }),
    body: { content: { "application/json": { schema: updateRoleRequestContract } } },
  },
  responses: {
    200: { description: "Role updated", content: { "application/json": { schema: roleResponseContract } } },
    401: error("UNAUTHENTICATED"),
    403: error("PERMISSION_DENIED or SIGN_IN_NOT_FINISHED or BAD_ORIGIN"),
    404: error("ROLE_NOT_FOUND"),
    409: error("OWNER_PROTECTED"),
    422: error("VALIDATION_FAILED"),
  },
});

openApiRegistry.registerPath({
  method: "delete",
  path: "/api/roles/{id}",
  summary: "Delete an unused non-owner role",
  tags: ["roles"],
  request: { params: z.object({ id: z.uuid() }) },
  responses: {
    204: { description: "Role deleted" },
    401: error("UNAUTHENTICATED"),
    403: error("PERMISSION_DENIED or SIGN_IN_NOT_FINISHED or BAD_ORIGIN"),
    404: error("ROLE_NOT_FOUND"),
    409: error("OWNER_PROTECTED or ROLE_IN_USE"),
  },
});

openApiRegistry.registerPath({
  method: "patch",
  path: "/api/auth/me",
  summary: "Update the signed-in staff member's dashboard language",
  tags: ["auth"],
  request: { body: { content: { "application/json": { schema: updateMyPreferencesRequestContract } } } },
  responses: {
    200: { description: "Updated", content: { "application/json": { schema: currentActorResponseContract } } },
    401: error("UNAUTHENTICATED"),
    403: error("SIGN_IN_NOT_FINISHED or BAD_ORIGIN"),
    422: error("VALIDATION_FAILED"),
  },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/auth/sessions",
  summary: "List active sessions (devices) for the signed-in staff member",
  tags: ["auth"],
  responses: {
    200: { description: "Active sessions", content: { "application/json": { schema: mySessionsResponseContract } } },
    401: error("UNAUTHENTICATED"),
    403: error("SIGN_IN_NOT_FINISHED"),
  },
});

openApiRegistry.registerPath({
  method: "delete",
  path: "/api/auth/sessions/{id}",
  summary: "Revoke one active session",
  tags: ["auth"],
  request: { params: z.object({ id: z.uuid() }) },
  responses: {
    204: { description: "Session revoked" },
    401: error("UNAUTHENTICATED"),
    403: error("SIGN_IN_NOT_FINISHED or BAD_ORIGIN"),
    404: error("NOT_FOUND"),
  },
});

openApiRegistry.registerPath({
  method: "post",
  path: "/api/auth/sessions/revoke-others",
  summary: "Sign out every other device",
  tags: ["auth"],
  responses: {
    204: { description: "Other sessions revoked" },
    401: error("UNAUTHENTICATED"),
    403: error("SIGN_IN_NOT_FINISHED or BAD_ORIGIN"),
  },
});

openApiRegistry.registerPath({
  method: "post",
  path: "/api/auth/backup-codes",
  summary: "Regenerate 10 backup codes after verifying a TOTP code",
  tags: ["auth"],
  request: { body: { content: { "application/json": { schema: regenerateBackupCodesRequestContract } } } },
  responses: {
    200: { description: "New backup codes (shown once)", content: { "application/json": { schema: backupCodesResponseContract } } },
    401: error("UNAUTHENTICATED"),
    403: error("SIGN_IN_NOT_FINISHED or BAD_ORIGIN"),
    422: error("INVALID_TWO_FACTOR_CODE"),
  },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/permissions",
  summary: "List the grouped permission catalog",
  tags: ["roles"],
  responses: {
    200: { description: "Grouped permission catalog", content: { "application/json": { schema: permissionsCatalogResponseContract } } },
    401: error("UNAUTHENTICATED"),
    403: error("PERMISSION_DENIED or SIGN_IN_NOT_FINISHED"),
  },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/roles",
  summary: "List all roles with member counts",
  tags: ["roles"],
  responses: {
    200: { description: "All roles", content: { "application/json": { schema: rolesListResponseContract } } },
    401: error("UNAUTHENTICATED"),
    403: error("PERMISSION_DENIED or SIGN_IN_NOT_FINISHED"),
  },
});

openApiRegistry.registerPath({
  method: "post",
  path: "/api/roles",
  summary: "Create a custom role (empty or copied from a non-owner role)",
  tags: ["roles"],
  request: { body: { content: { "application/json": { schema: createRoleRequestContract } } } },
  responses: {
    201: { description: "Role created", content: { "application/json": { schema: roleResponseContract } } },
    401: error("UNAUTHENTICATED"),
    403: error("PERMISSION_DENIED or SIGN_IN_NOT_FINISHED or BAD_ORIGIN"),
    404: error("ROLE_NOT_FOUND"),
    409: error("OWNER_PROTECTED"),
    422: error("VALIDATION_FAILED"),
  },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/roles/{id}",
  summary: "Get one role with its member count",
  tags: ["roles"],
  request: { params: z.object({ id: z.uuid() }) },
  responses: {
    200: { description: "Role details", content: { "application/json": { schema: roleResponseContract } } },
    401: error("UNAUTHENTICATED"),
    403: error("PERMISSION_DENIED or SIGN_IN_NOT_FINISHED"),
    404: error("ROLE_NOT_FOUND"),
  },
});

openApiRegistry.registerPath({
  method: "patch",
  path: "/api/roles/{id}",
  summary: "Update a non-owner role's names, descriptions, or permissions",
  tags: ["roles"],
  request: {
    params: z.object({ id: z.uuid() }),
    body: { content: { "application/json": { schema: updateRoleRequestContract } } },
  },
  responses: {
    200: { description: "Role updated", content: { "application/json": { schema: roleResponseContract } } },
    401: error("UNAUTHENTICATED"),
    403: error("PERMISSION_DENIED or SIGN_IN_NOT_FINISHED or BAD_ORIGIN"),
    404: error("ROLE_NOT_FOUND"),
    409: error("OWNER_PROTECTED"),
    422: error("VALIDATION_FAILED"),
  },
});

openApiRegistry.registerPath({
  method: "delete",
  path: "/api/roles/{id}",
  summary: "Delete an unused non-owner role",
  tags: ["roles"],
  request: { params: z.object({ id: z.uuid() }) },
  responses: {
    204: { description: "Role deleted" },
    401: error("UNAUTHENTICATED"),
    403: error("PERMISSION_DENIED or SIGN_IN_NOT_FINISHED or BAD_ORIGIN"),
    404: error("ROLE_NOT_FOUND"),
    409: error("OWNER_PROTECTED or ROLE_IN_USE"),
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

openApiRegistry.registerPath({
  method: "get",
  path: "/api/permissions",
  summary: "List the grouped permission catalog",
  tags: ["roles"],
  responses: {
    200: { description: "Grouped permission catalog", content: { "application/json": { schema: permissionsCatalogResponseContract } } },
    401: error("UNAUTHENTICATED"),
    403: error("PERMISSION_DENIED or SIGN_IN_NOT_FINISHED"),
  },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/roles",
  summary: "List all roles with member counts",
  tags: ["roles"],
  responses: {
    200: { description: "All roles", content: { "application/json": { schema: rolesListResponseContract } } },
    401: error("UNAUTHENTICATED"),
    403: error("PERMISSION_DENIED or SIGN_IN_NOT_FINISHED"),
  },
});

openApiRegistry.registerPath({
  method: "post",
  path: "/api/roles",
  summary: "Create a custom role (empty or copied from a non-owner role)",
  tags: ["roles"],
  request: { body: { content: { "application/json": { schema: createRoleRequestContract } } } },
  responses: {
    201: { description: "Role created", content: { "application/json": { schema: roleResponseContract } } },
    401: error("UNAUTHENTICATED"),
    403: error("PERMISSION_DENIED or SIGN_IN_NOT_FINISHED or BAD_ORIGIN"),
    404: error("ROLE_NOT_FOUND"),
    409: error("OWNER_PROTECTED"),
    422: error("VALIDATION_FAILED"),
  },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/roles/{id}",
  summary: "Get one role with its member count",
  tags: ["roles"],
  request: { params: z.object({ id: z.uuid() }) },
  responses: {
    200: { description: "Role details", content: { "application/json": { schema: roleResponseContract } } },
    401: error("UNAUTHENTICATED"),
    403: error("PERMISSION_DENIED or SIGN_IN_NOT_FINISHED"),
    404: error("ROLE_NOT_FOUND"),
  },
});

openApiRegistry.registerPath({
  method: "patch",
  path: "/api/roles/{id}",
  summary: "Update a non-owner role's names, descriptions, or permissions",
  tags: ["roles"],
  request: {
    params: z.object({ id: z.uuid() }),
    body: { content: { "application/json": { schema: updateRoleRequestContract } } },
  },
  responses: {
    200: { description: "Role updated", content: { "application/json": { schema: roleResponseContract } } },
    401: error("UNAUTHENTICATED"),
    403: error("PERMISSION_DENIED or SIGN_IN_NOT_FINISHED or BAD_ORIGIN"),
    404: error("ROLE_NOT_FOUND"),
    409: error("OWNER_PROTECTED"),
    422: error("VALIDATION_FAILED"),
  },
});

openApiRegistry.registerPath({
  method: "delete",
  path: "/api/roles/{id}",
  summary: "Delete an unused non-owner role",
  tags: ["roles"],
  request: { params: z.object({ id: z.uuid() }) },
  responses: {
    204: { description: "Role deleted" },
    401: error("UNAUTHENTICATED"),
    403: error("PERMISSION_DENIED or SIGN_IN_NOT_FINISHED or BAD_ORIGIN"),
    404: error("ROLE_NOT_FOUND"),
    409: error("OWNER_PROTECTED or ROLE_IN_USE"),
  },
});

openApiRegistry.registerPath({
  method: "patch",
  path: "/api/auth/me",
  summary: "Update the signed-in staff member's dashboard language",
  tags: ["auth"],
  request: { body: { content: { "application/json": { schema: updateMyPreferencesRequestContract } } } },
  responses: {
    200: { description: "Updated", content: { "application/json": { schema: currentActorResponseContract } } },
    401: error("UNAUTHENTICATED"),
    403: error("SIGN_IN_NOT_FINISHED or BAD_ORIGIN"),
    422: error("VALIDATION_FAILED"),
  },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/auth/sessions",
  summary: "List active sessions (devices) for the signed-in staff member",
  tags: ["auth"],
  responses: {
    200: { description: "Active sessions", content: { "application/json": { schema: mySessionsResponseContract } } },
    401: error("UNAUTHENTICATED"),
    403: error("SIGN_IN_NOT_FINISHED"),
  },
});

openApiRegistry.registerPath({
  method: "delete",
  path: "/api/auth/sessions/{id}",
  summary: "Revoke one active session",
  tags: ["auth"],
  request: { params: z.object({ id: z.uuid() }) },
  responses: {
    204: { description: "Session revoked" },
    401: error("UNAUTHENTICATED"),
    403: error("SIGN_IN_NOT_FINISHED or BAD_ORIGIN"),
    404: error("NOT_FOUND"),
  },
});

openApiRegistry.registerPath({
  method: "post",
  path: "/api/auth/sessions/revoke-others",
  summary: "Sign out every other device",
  tags: ["auth"],
  responses: {
    204: { description: "Other sessions revoked" },
    401: error("UNAUTHENTICATED"),
    403: error("SIGN_IN_NOT_FINISHED or BAD_ORIGIN"),
  },
});

openApiRegistry.registerPath({
  method: "post",
  path: "/api/auth/backup-codes",
  summary: "Regenerate 10 backup codes after verifying a TOTP code",
  tags: ["auth"],
  request: { body: { content: { "application/json": { schema: regenerateBackupCodesRequestContract } } } },
  responses: {
    200: { description: "New backup codes (shown once)", content: { "application/json": { schema: backupCodesResponseContract } } },
    401: error("UNAUTHENTICATED"),
    403: error("SIGN_IN_NOT_FINISHED or BAD_ORIGIN"),
    422: error("INVALID_TWO_FACTOR_CODE"),
  },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/permissions",
  summary: "List the grouped permission catalog",
  tags: ["roles"],
  responses: {
    200: { description: "Grouped permission catalog", content: { "application/json": { schema: permissionsCatalogResponseContract } } },
    401: error("UNAUTHENTICATED"),
    403: error("PERMISSION_DENIED or SIGN_IN_NOT_FINISHED"),
  },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/roles",
  summary: "List all roles with member counts",
  tags: ["roles"],
  responses: {
    200: { description: "All roles", content: { "application/json": { schema: rolesListResponseContract } } },
    401: error("UNAUTHENTICATED"),
    403: error("PERMISSION_DENIED or SIGN_IN_NOT_FINISHED"),
  },
});

openApiRegistry.registerPath({
  method: "post",
  path: "/api/roles",
  summary: "Create a custom role (empty or copied from a non-owner role)",
  tags: ["roles"],
  request: { body: { content: { "application/json": { schema: createRoleRequestContract } } } },
  responses: {
    201: { description: "Role created", content: { "application/json": { schema: roleResponseContract } } },
    401: error("UNAUTHENTICATED"),
    403: error("PERMISSION_DENIED or SIGN_IN_NOT_FINISHED or BAD_ORIGIN"),
    404: error("ROLE_NOT_FOUND"),
    409: error("OWNER_PROTECTED"),
    422: error("VALIDATION_FAILED"),
  },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/roles/{id}",
  summary: "Get one role with its member count",
  tags: ["roles"],
  request: { params: z.object({ id: z.uuid() }) },
  responses: {
    200: { description: "Role details", content: { "application/json": { schema: roleResponseContract } } },
    401: error("UNAUTHENTICATED"),
    403: error("PERMISSION_DENIED or SIGN_IN_NOT_FINISHED"),
    404: error("ROLE_NOT_FOUND"),
  },
});

openApiRegistry.registerPath({
  method: "patch",
  path: "/api/roles/{id}",
  summary: "Update a non-owner role's names, descriptions, or permissions",
  tags: ["roles"],
  request: {
    params: z.object({ id: z.uuid() }),
    body: { content: { "application/json": { schema: updateRoleRequestContract } } },
  },
  responses: {
    200: { description: "Role updated", content: { "application/json": { schema: roleResponseContract } } },
    401: error("UNAUTHENTICATED"),
    403: error("PERMISSION_DENIED or SIGN_IN_NOT_FINISHED or BAD_ORIGIN"),
    404: error("ROLE_NOT_FOUND"),
    409: error("OWNER_PROTECTED"),
    422: error("VALIDATION_FAILED"),
  },
});

openApiRegistry.registerPath({
  method: "delete",
  path: "/api/roles/{id}",
  summary: "Delete an unused non-owner role",
  tags: ["roles"],
  request: { params: z.object({ id: z.uuid() }) },
  responses: {
    204: { description: "Role deleted" },
    401: error("UNAUTHENTICATED"),
    403: error("PERMISSION_DENIED or SIGN_IN_NOT_FINISHED or BAD_ORIGIN"),
    404: error("ROLE_NOT_FOUND"),
    409: error("OWNER_PROTECTED or ROLE_IN_USE"),
  },
});
