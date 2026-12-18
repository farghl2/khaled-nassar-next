import { InvalidInputError, NotFoundError } from "@/server/platform/errors/application-errors";

/** Errors of the readers module (spec 09 §3.9). */

export class ContactMessageNotFoundError extends NotFoundError {
  constructor() {
    super("CONTACT_MESSAGE_NOT_FOUND", "No message with this id");
  }
}

export class ContactMessageInvalidError extends InvalidInputError {
  constructor(field: "name" | "contact" | "message", reason: "too_short" | "too_long") {
    super("VALIDATION_FAILED", "Some fields are not valid", { [field]: [reason] });
  }
}
