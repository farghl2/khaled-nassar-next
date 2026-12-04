import { ConflictError, InvalidInputError, NotFoundError } from "@/server/platform/errors/application-errors";

/** Domain errors of the story-files module (spec 05 §3.6). platform/http maps each kind to its status. */

export class StoryFileNotFoundError extends NotFoundError {
  constructor() {
    super("STORY_FILE_NOT_FOUND", "Story file not found");
  }
}

export class StoryFileSlugInvalidError extends InvalidInputError {
  constructor() {
    super("STORY_FILE_SLUG_INVALID", "Use lowercase English letters, digits and single hyphens (2 to 80 characters)", { slug: ["invalid"] });
  }
}

export class StoryFileSlugTakenError extends ConflictError {
  constructor(readonly suggestion: string) {
    super("STORY_FILE_SLUG_TAKEN", "Another story file uses this slug", { slug: ["taken"] });
    this.meta = { suggestion };
  }
}

export class StoryFileSlugReservedError extends ConflictError {
  constructor() {
    super("STORY_FILE_SLUG_RESERVED", "This address was used before and now redirects", { slug: ["reserved"] });
  }
}

export class StoryFileSlugChangeNotConfirmedError extends InvalidInputError {
  constructor() {
    super("STORY_FILE_SLUG_CHANGE_NOT_CONFIRMED", "Confirm that the old address will redirect to the new one", { confirmRedirect: ["required"] });
  }
}

export type ReadinessItem = "slug" | "image" | "language";

export class StoryFileNotReadyError extends InvalidInputError {
  constructor(readonly missing: readonly ReadinessItem[]) {
    super("STORY_FILE_NOT_READY", `Add before making it public: ${missing.join(", ")}`);
    this.meta = { missing: [...missing] };
  }
}

export class StoryFileStatusConflictError extends ConflictError {
  constructor() {
    super("STORY_FILE_STATUS_CONFLICT", "The file's status doesn't allow this; reload and try again");
  }
}

export class StoryFileNotDeletableError extends ConflictError {
  constructor() {
    super("STORY_FILE_NOT_DELETABLE", "Only a draft that was never public can be deleted; close it instead");
  }
}

export class StoryFileClosedError extends InvalidInputError {
  constructor(readonly storyFileIds: readonly string[]) {
    super("STORY_FILE_CLOSED", "A closed story file can't take new articles", { storyFileIds: ["closed"] });
    this.meta = { storyFileIds: [...storyFileIds] };
  }
}

export class StoryFilesPerArticleLimitError extends InvalidInputError {
  constructor(limit: number) {
    super("STORY_FILES_PER_ARTICLE_LIMIT", `An article can be in at most ${limit} story files`, { storyFileIds: ["too_many"] });
  }
}

export class StoryFilesNotFoundError extends InvalidInputError {
  constructor(readonly missingIds: readonly string[]) {
    super("STORY_FILES_NOT_FOUND", `Unknown story files: ${missingIds.join(", ")}`, { storyFileIds: ["not_found"] });
    this.meta = { missingIds: [...missingIds] };
  }
}

export class TimelineEventNotFoundError extends NotFoundError {
  constructor() {
    super("TIMELINE_EVENT_NOT_FOUND", "Timeline event not found");
  }
}

export class TimelineEventIsLinkedError extends ConflictError {
  constructor() {
    super("TIMELINE_EVENT_IS_LINKED", "This event comes from a linked article; hide it, or remove the article from the file");
  }
}

export class TimelineMoveNotAllowedError extends ConflictError {
  constructor() {
    super("TIMELINE_MOVE_NOT_ALLOWED", "Events move only within their own day; change the date to move it to another day");
  }
}

export class KeyQuestionNotFoundError extends NotFoundError {
  constructor() {
    super("KEY_QUESTION_NOT_FOUND", "Key question not found");
  }
}

export class KeyQuestionLimitError extends InvalidInputError {
  constructor(limit: number) {
    super("KEY_QUESTION_LIMIT", `A story file has at most ${limit} key questions`);
  }
}

export class SupportingArticleNotUsableError extends InvalidInputError {
  constructor() {
    super("SUPPORTING_ARTICLE_NOT_USABLE", "Choose an article that exists and isn't archived", { supportingArticleId: ["not_usable"] });
  }
}

export class OrderMismatchError extends InvalidInputError {
  constructor() {
    super("ORDER_MISMATCH", "The list changed meanwhile; reload and try again");
  }
}

export function fieldInvalid(field: string, reason: string, message: string): InvalidInputError {
  return new InvalidInputError("VALIDATION_FAILED", message, { [field]: [reason] });
}
