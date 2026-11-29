import {
  ApplicationError,
  ConflictError,
  ForbiddenError,
  LockedError,
  NotFoundError,
} from "@/server/platform/errors/application-errors";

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

export class InvalidTwoFactorCodeError extends ApplicationError {
  readonly kind = "invalid";

  constructor() {
    super("INVALID_TWO_FACTOR_CODE", "That code isn't right. Check the app and try again.", { code: ["invalid"] });
  }
}

/** Five wrong codes: the partial session ends and sign-in starts again from the password. */
export class TooManyCodesError extends ApplicationError {
  readonly kind = "unauthenticated";

  constructor() {
    super("TOO_MANY_CODES", "Too many wrong codes. Sign in again.");
  }
}

export class WeakPasswordError extends ApplicationError {
  readonly kind = "invalid";

  constructor(field: string, problems: string[]) {
    super("WEAK_PASSWORD", "Choose a stronger password", { [field]: problems });
  }
}

/** The request doesn't fit where the person is in sign-in, e.g. setting up 2FA twice. */
export class WrongSignInStepError extends ApplicationError {
  readonly kind = "conflict";

  constructor(message: string) {
    super("WRONG_SIGN_IN_STEP", message);
  }
}

export class EmailTakenError extends ConflictError {
  constructor() {
    super("EMAIL_TAKEN", "This email address is already in use.", { email: ["taken"] });
  }
}

export class OwnerProtectedError extends ConflictError {
  constructor(message = "The owner account or role cannot be modified this way.") {
    super("OWNER_PROTECTED", message);
  }
}

export class StaffNotFoundError extends NotFoundError {
  constructor() {
    super("NOT_FOUND", "Staff member not found.");
  }
}

export class RoleInUseError extends ConflictError {
  constructor() {
    super("ROLE_IN_USE", "This role is still assigned to staff members");
  }
}

export class RoleNotFoundError extends NotFoundError {
  constructor() {
    super("ROLE_NOT_FOUND", "Role not found.", { roleId: ["invalid"] });
  }
}

export class StaffRemovedError extends ConflictError {
  constructor() {
    super("STAFF_REMOVED", "Removed staff accounts cannot be reactivated.");
  }
}
