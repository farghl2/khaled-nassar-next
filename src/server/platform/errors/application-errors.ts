/**
 * Typed errors thrown by domain and application code. They say what went wrong in business terms;
 * src/server/platform/http maps each kind to an HTTP status in one place (CLAUDE.md Rule 5, ADR 012).
 */
export type ErrorKind =
  | "not_found"
  | "conflict"
  | "permission_denied"
  | "invalid"
  | "unavailable"
  | "unauthenticated"
  | "locked"
  | "rate_limited";

export abstract class ApplicationError extends Error {
  abstract readonly kind: ErrorKind;
  /** Extra data for the response's top-level `meta`, e.g. what blocks a delete (spec 04 §5). */
  meta?: Record<string, unknown>;

  constructor(
    readonly code: string,
    message: string,
    readonly fieldErrors?: Record<string, string[]>,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class NotFoundError extends ApplicationError {
  readonly kind = "not_found";
}

export class ConflictError extends ApplicationError {
  readonly kind = "conflict";
}

export class InvalidInputError extends ApplicationError {
  readonly kind = "invalid";
}

export class ServiceUnavailableError extends ApplicationError {
  readonly kind = "unavailable";
}

export class PermissionDeniedError extends ApplicationError {
  readonly kind = "permission_denied";

  constructor(permission: string) {
    super("PERMISSION_DENIED", `Missing permission: ${permission}`);
  }
}

/** A forbidden action that isn't a missing permission: owner-only, sign-in not finished, bad origin. */
export class ForbiddenError extends ApplicationError {
  readonly kind = "permission_denied";
}

/** No valid session. */
export class UnauthenticatedError extends ApplicationError {
  readonly kind = "unauthenticated";

  constructor(message = "Sign in to continue") {
    super("UNAUTHENTICATED", message);
  }
}

/** Something is locked for a while, e.g. an account after repeated wrong passwords. */
export class LockedError extends ApplicationError {
  readonly kind = "locked";

  constructor(
    code: string,
    message: string,
    readonly retryAfterSeconds: number,
  ) {
    super(code, message);
  }
}

/** Too many requests from one place in a short time. */
export class RateLimitedError extends ApplicationError {
  readonly kind = "rate_limited";

  constructor(readonly retryAfterSeconds: number) {
    super("RATE_LIMITED", "Too many attempts. Wait a little and try again.");
  }
}
