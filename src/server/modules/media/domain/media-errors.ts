import { ApplicationError, ConflictError, InvalidInputError, NotFoundError } from "@/server/platform/errors/application-errors";

export class MediaTypeNotAllowedError extends InvalidInputError {
  constructor(mimeType: string) {
    super("MEDIA_TYPE_NOT_ALLOWED", `File type ${mimeType} is not allowed`, { contentType: ["unsupported"] });
  }
}

export class MediaTooLargeError extends InvalidInputError {
  constructor(maxBytes: number) {
    super("MEDIA_TOO_LARGE", `File exceeds maximum size of ${maxBytes} bytes`, { bytes: ["too_large"] });
  }
}

export class CreditRequiredError extends InvalidInputError {
  constructor() {
    super("MEDIA_CREDIT_REQUIRED", "Public images require a credit", { credit: ["required"] });
  }
}

export class UploadExpiredError extends ConflictError {
  constructor() {
    super("MEDIA_UPLOAD_EXPIRED", "Upload link has expired");
  }
}

export class UploadedFileMismatchError extends InvalidInputError {
  constructor(reason: string) {
    super("MEDIA_FILE_MISMATCH", reason);
  }
}

export interface MediaUsageRef {
  ownerType: string;
  ownerId: string;
  role: string;
  title?: string;
  href?: string;
}

export class MediaInUseError extends ApplicationError {
  readonly kind = "conflict" as const;

  constructor(readonly usages: readonly MediaUsageRef[]) {
    super("MEDIA_IN_USE", "This file is still used and cannot be deleted");
  }
}

export class MediaNotFoundError extends NotFoundError {
  constructor() {
    super("MEDIA_NOT_FOUND", "Media file not found");
  }
}

export class UploadNotFoundError extends NotFoundError {
  constructor() {
    super("MEDIA_UPLOAD_NOT_FOUND", "Upload session not found");
  }
}

export class MediaNotReadyError extends ConflictError {
  constructor(message = "Media file is not in a valid state for this operation") {
    super("MEDIA_NOT_READY", message);
  }
}
