import { ApplicationError, ForbiddenError, LockedError } from "@/server/platform/errors/application-errors";

/** The same answer for an unknown email and a wrong password, so accounts can't be discovered. */
export class InvalidCredentialsError extends ApplicationError {
  readonly kind = "unauthenticated";

  constructor() {
    super("INVALID_CREDENTIALS", "The email or password is wrong");
  }
}

export class AccountLockedError extends LockedError {
  constructor(retryAfterSeconds: number) {
    super("ACCOUNT_LOCKED", "Too many wrong passwords. The account is locked for a while.", retryAfterSeconds);
  }
}

/** Only shown after a correct password: suspended, expired or removed. */
export class AccountNotActiveError extends ForbiddenError {
  constructor() {
    super("ACCOUNT_NOT_ACTIVE", "This account can't sign in. Ask the owner.");
  }
}

/** A partial session (password checked) used on a route that needs a finished sign-in. */
export class SignInNotFinishedError extends ForbiddenError {
  constructor() {
    super("SIGN_IN_NOT_FINISHED", "Finish signing in first");
  }
}
