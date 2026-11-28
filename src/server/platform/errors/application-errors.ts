/**
 * Typed errors thrown by domain and application code. They say what went wrong in business terms;
 * src/server/platform/http maps each kind to an HTTP status in one place (CLAUDE.md Rule 5, ADR 012).
 */
export type ErrorKind = "not_found" | "conflict" | "permission_denied" | "invalid" | "unavailable";

export abstract class ApplicationError extends Error {
  abstract readonly kind: ErrorKind;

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
