// Public surface of the access module. Importing it also registers its routes in the OpenAPI document.
import "./http/access.openapi";

export {
  createListMySessionsHandler,
  createRegenerateBackupCodesHandler,
  createRevokeOtherSessionsHandler,
  createRevokeSessionHandler,
  createUpdateMeHandler,
} from "./http/account.routes";
export { createGetMeHandler, createSignInHandler, createSignOutHandler } from "./http/auth.routes";
export { CookieActorResolver } from "./http/cookie-actor-resolver";
export {
  createCreateRoleHandler,
  createDeleteRoleHandler,
  createGetRoleHandler,
  createListPermissionsHandler,
  createListRolesHandler,
  createUpdateRoleHandler,
} from "./http/roles.routes";
export {
  createCreateStaffHandler,
  createGetStaffActivityHandler,
  createGetStaffHandler,
  createGetStaffSignInsHandler,
  createListStaffHandler,
  createListStaffRolesHandler,
  createReactivateStaffHandler,
  createRemoveStaffHandler,
  createResetStaffPasswordHandler,
  createResetStaffTwoFactorHandler,
  createSuspendStaffHandler,
  createUpdateStaffHandler,
} from "./http/staff.routes";
export {
  createChangePasswordHandler,
  createConfirmTwoFactorHandler,
  createStartTwoFactorHandler,
  createVerifyTwoFactorHandler,
} from "./http/two-factor.routes";
