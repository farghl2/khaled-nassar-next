import { InvalidInputError } from "@/server/platform/errors/application-errors";

/** Domain errors of the lead-story pin (spec 06 §4.2). platform/http maps each kind to its status. */

/** The article isn't published in the pin's language (or doesn't exist, or is archived). */
export class LeadStoryTargetInvalidError extends InvalidInputError {
  constructor() {
    super("LEAD_STORY_TARGET_INVALID", "Choose an article that is published in this language", { articleId: ["not_published"] });
  }
}

/** The end of the pin is less than 1 hour or more than 7 days away. */
export class LeadStoryDurationInvalidError extends InvalidInputError {
  constructor() {
    super("LEAD_STORY_DURATION_INVALID", "Pin for 1 hour to 7 days, or until you remove it", { pinnedUntil: ["out_of_range"] });
  }
}
