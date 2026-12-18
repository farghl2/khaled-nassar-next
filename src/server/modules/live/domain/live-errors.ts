import { ConflictError, InvalidInputError, NotFoundError } from "@/server/platform/errors/application-errors";

/** Domain errors of live coverage (spec 06 §3.2). platform/http maps each kind to its status. */

export class LiveNotFoundError extends NotFoundError {
  constructor() {
    super("LIVE_NOT_FOUND", "This live coverage doesn't exist");
  }
}

export class LiveUpdateNotFoundError extends NotFoundError {
  constructor() {
    super("LIVE_UPDATE_NOT_FOUND", "This update doesn't exist");
  }
}

/** Editing, posting to or ending a coverage that has already ended. */
export class LiveEndedError extends ConflictError {
  constructor() {
    super("LIVE_ENDED", "This live coverage has ended");
  }
}

/** Another coverage uses the slug; `meta.suggestion` is the first free `slug-2`, `slug-3` … */
export class LiveSlugTakenError extends ConflictError {
  constructor(readonly suggestion: string) {
    super("LIVE_SLUG_TAKEN", "Another live coverage uses this address", { slug: ["taken"] });
    this.meta = { suggestion };
  }
}

/** A text outside its length, or a slug that isn't lowercase English. `field` names the input. */
export class LiveInvalidError extends InvalidInputError {
  constructor(field: "slug" | "title" | "pinnedSummary" | "text" | "articleId") {
    super("VALIDATION_FAILED", "Some fields are not valid", { [field]: ["invalid"] });
  }
}
