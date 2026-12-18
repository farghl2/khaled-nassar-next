import { InvalidInputError, NotFoundError, ConflictError } from "@/server/platform/errors/application-errors";

/** Errors of the works module (spec 10 §3.4). */

export class WorkNotFoundError extends NotFoundError {
  constructor() {
    super("WORK_NOT_FOUND", "No work with this id");
  }
}

export class ReviewNotFoundError extends NotFoundError {
  constructor() {
    super("REVIEW_NOT_FOUND", "No review with this id");
  }
}

export class ProofreadingRequestNotFoundError extends NotFoundError {
  constructor() {
    super("PROOFREADING_REQUEST_NOT_FOUND", "No proofreading request with this id");
  }
}

/** One field that breaks a rule; the reason is a short code the form turns into words. */
export class WorksFieldError extends InvalidInputError {
  constructor(field: string, reason: string) {
    super("VALIDATION_FAILED", "Some fields are not valid", { [field]: [reason] });
  }
}

export class ReviewNeedsPermissionError extends InvalidInputError {
  constructor() {
    super("REVIEW_NEEDS_PERMISSION", "A review can't be visible without its author's permission", { hasPermission: ["required"] });
  }
}

export class ReviewWorkNotFoundError extends InvalidInputError {
  constructor() {
    super("REVIEW_WORK_NOT_FOUND", "The related work doesn't exist", { workId: ["not_found"] });
  }
}

export class OrderMismatchError extends ConflictError {
  constructor() {
    super("ORDER_MISMATCH", "The list changed since it was loaded. Reload and try again.");
  }
}

export class SampleUploadInvalidError extends InvalidInputError {
  constructor() {
    super("SAMPLE_UPLOAD_INVALID", "The sample file couldn't be attached. Choose it again.", { sample: ["invalid"] });
  }
}

export class SampleDeletedError extends ConflictError {
  constructor() {
    super("SAMPLE_DELETED", "The sample was deleted after the request was archived");
  }
}
