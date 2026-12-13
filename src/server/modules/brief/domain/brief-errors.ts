import { ConflictError, InvalidInputError, NotFoundError } from "@/server/platform/errors/application-errors";

/** Domain errors of the brief module (spec 06 §3.1). platform/http maps each kind to its status. */

export class BriefNotFoundError extends NotFoundError {
  constructor() {
    super("BRIEF_NOT_FOUND", "Brief not found");
  }
}

/** A brief already exists for this language and day; `meta.id` opens it. */
export class BriefExistsError extends ConflictError {
  constructor(readonly existingId: string) {
    super("BRIEF_EXISTS", "There is already a brief for this language and day");
    this.meta = { id: existingId };
  }
}

export class BriefItemCountError extends InvalidInputError {
  constructor(message: string) {
    super("BRIEF_ITEM_COUNT", message, { items: ["count"] });
  }
}

export class BriefScheduleInvalidError extends InvalidInputError {
  constructor() {
    super("BRIEF_SCHEDULE_INVALID", "Choose a future time on the brief's day, or from 18:00 the evening before", { scheduledAt: ["invalid"] });
  }
}

/** Someone saved the brief after it was loaded (the version is its `updatedAt`). */
export class BriefChangedError extends ConflictError {
  constructor() {
    super("BRIEF_CHANGED", "Someone else saved this brief. Reload to see their changes");
  }
}

export class BriefPublishedCantDeleteError extends ConflictError {
  constructor() {
    super("BRIEF_PUBLISHED", "A published brief can't be deleted; unpublish it instead");
  }
}

/** The action doesn't fit the brief's status, e.g. cancelling the schedule of a draft. */
export class BriefWrongStateError extends ConflictError {
  constructor(action: string, status: string) {
    super("BRIEF_WRONG_STATE", `Can't ${action} a brief that is ${status}`);
  }
}

export class BriefAudioTooLargeError extends InvalidInputError {
  constructor(maxBytes: number) {
    super("BRIEF_AUDIO_TOO_LARGE", `The audio file is larger than ${Math.round(maxBytes / (1024 * 1024))} MB`, { audioMediaId: ["too_large"] });
  }
}

/** A linked article isn't published in the brief's language; the field names the item (`items.{n}.articleId`). */
export class BriefArticleNotPublishedError extends InvalidInputError {
  constructor(itemIndexes: readonly number[]) {
    super(
      "BRIEF_ARTICLE_NOT_PUBLISHED",
      "Link an article that is published in the brief's language",
      Object.fromEntries(itemIndexes.map((index) => [`items.${index}.articleId`, ["not_published"]])),
    );
  }
}

export function briefFieldInvalid(field: string, reason: string, message: string): InvalidInputError {
  return new InvalidInputError("VALIDATION_FAILED", message, { [field]: [reason] });
}
