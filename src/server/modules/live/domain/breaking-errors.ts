import { ConflictError, InvalidInputError, NotFoundError } from "@/server/platform/errors/application-errors";

/** Domain errors of the breaking banner (spec 06 §3.2). platform/http maps each kind to its status. */

export class BreakingNotFoundError extends NotFoundError {
  constructor() {
    super("BREAKING_NOT_FOUND", "This breaking banner doesn't exist");
  }
}

/** "Show banner" while another banner is on in that language, without `replaceCurrent`. `meta.current` is that banner. */
export class BreakingActiveError extends ConflictError {
  constructor(current: Record<string, unknown>) {
    super("BREAKING_ACTIVE", "A breaking banner is on in this language. Replace it?");
    this.meta = { current };
  }
}

/** Hiding or changing a banner that has already ended. */
export class BreakingNotActiveError extends ConflictError {
  constructor() {
    super("BREAKING_NOT_ACTIVE", "This breaking banner has already ended");
  }
}

/** The end is in the past, more than 72 hours after the start, or the duration isn't one of the choices. */
export class BreakingDurationInvalidError extends InvalidInputError {
  constructor() {
    super("BREAKING_DURATION_INVALID", "Show the banner for 1, 3, 6, 12 or 24 hours, or until a time at most 72 hours after it started", { endsAt: ["out_of_range"] });
  }
}

/** Not a breaking article published in that language, a coverage that isn't live there, or no target at all. */
export class BreakingTargetInvalidError extends InvalidInputError {
  constructor(field: "articleId" | "liveCoverageId" = "articleId") {
    super("BREAKING_TARGET_INVALID", "Choose a breaking article published in this language, or a live coverage", { [field]: ["invalid_target"] });
  }
}
