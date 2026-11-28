// Public surface of the access module. Importing it also registers its routes in the OpenAPI document.
import "./http/access.openapi";

export { createGetMeHandler, createSignInHandler, createSignOutHandler } from "./http/auth.routes";
export { CookieActorResolver } from "./http/cookie-actor-resolver";
export {
  createChangePasswordHandler,
  createConfirmTwoFactorHandler,
  createStartTwoFactorHandler,
  createVerifyTwoFactorHandler,
} from "./http/two-factor.routes";
