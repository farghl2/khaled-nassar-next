import {
  ConflictError,
  ForbiddenError,
  InvalidInputError,
  LockedError,
  NotFoundError,
} from "@/server/platform/errors/application-errors";

/** Domain errors of the articles module (spec 03 §3.9). platform/http maps each kind to its status. */

export class ArticleNotFoundError extends NotFoundError {
  constructor() {
    super("ARTICLE_NOT_FOUND", "Article not found");
  }
}

export class TranslationNotFoundError extends NotFoundError {
  constructor() {
    super("ARTICLE_TRANSLATION_NOT_FOUND", "This article has no version in that language");
  }
}

export class SlugInvalidError extends InvalidInputError {
  constructor() {
    super("ARTICLE_SLUG_INVALID", "Use lowercase English letters, digits and single hyphens (2 to 80 characters)", {
      slug: ["invalid"],
    });
  }
}

export class SlugTakenError extends ConflictError {
  constructor(readonly suggestion: string) {
    super("ARTICLE_SLUG_TAKEN", `This slug is already used. Try ${suggestion}`, { slug: ["taken"] });
  }
}

export class SlugReservedError extends ConflictError {
  constructor() {
    super("ARTICLE_SLUG_RESERVED", "This slug was used before and now redirects", { slug: ["reserved"] });
  }
}

export class SlugChangeNotConfirmedError extends InvalidInputError {
  constructor() {
    super("ARTICLE_SLUG_CHANGE_NOT_CONFIRMED", "Changing a published slug needs confirmation: old links will redirect", {
      confirmRedirect: ["required"],
    });
  }
}

export type RequirementCode =
  | "HEADLINE"
  | "WHAT_HAPPENED"
  | "SECTION"
  | "TYPE"
  | "FEATURED_IMAGE"
  | "SLUG"
  | "SOURCES"
  | "SPONSOR"
  | "MEDIA_READY";

export type MissingRequirement = { code: RequirementCode; field: string };

export class RequirementsMissingError extends InvalidInputError {
  constructor(readonly missing: readonly MissingRequirement[]) {
    super(
      "ARTICLE_REQUIREMENTS_MISSING",
      `${missing.length} required item(s) missing before publishing`,
      Object.fromEntries(missing.map((item) => [item.field, [item.code]])),
    );
  }
}

export class ChecklistIncompleteError extends InvalidInputError {
  constructor(readonly unanswered: readonly string[]) {
    super("ARTICLE_CHECKLIST_INCOMPLETE", "Answer every checklist question", { checklist: ["incomplete"] });
  }
}

export class ChecklistRiskyNotConfirmedError extends InvalidInputError {
  constructor() {
    super("ARTICLE_CHECKLIST_RISKY_NOT_CONFIRMED", "One answer needs care. Confirm to publish anyway", {
      confirmRisky: ["required"],
    });
  }
}

export class ArticleStatusConflictError extends ConflictError {
  constructor(action: string, status: string) {
    super("ARTICLE_STATUS_CONFLICT", `Can't ${action} an article that is ${status}`);
  }
}

export class ArticleArchivedError extends ConflictError {
  constructor() {
    super("ARTICLE_ARCHIVED", "This article is archived. Restore it first");
  }
}

export class ArticleEditConflictError extends ConflictError {
  constructor(readonly currentVersion: number) {
    super("ARTICLE_EDIT_CONFLICT", "This article changed in another tab or by someone else");
  }
}

export class ArticleOpenedElsewhereError extends LockedError {
  constructor(
    readonly holderName: string,
    retryAfterSeconds: number,
  ) {
    super("ARTICLE_OPENED_ELSEWHERE", `${holderName} is editing this article`, retryAfterSeconds);
  }
}

/** Another request saved this article after it was loaded (spec 03 §3.3): reload and try again. */
export class ArticleChangedError extends ConflictError {
  constructor() {
    super("ARTICLE_CHANGED", "This article changed meanwhile. Reload and try again");
  }
}

export class TranslationExistsError extends ConflictError {
  constructor() {
    super("ARTICLE_TRANSLATION_EXISTS", "This article already has a version in that language");
  }
}

export class ScheduleTimeInvalidError extends InvalidInputError {
  constructor() {
    super("ARTICLE_SCHEDULE_TIME_INVALID", "Choose a time at least 2 minutes from now and within a year", {
      publishAt: ["invalid"],
    });
  }
}

export class ReasonRequiredError extends InvalidInputError {
  constructor() {
    super("ARTICLE_REASON_REQUIRED", "Write the reason (1 to 500 characters)", { reason: ["required"] });
  }
}

export class CorrectionDescriptionRequiredError extends InvalidInputError {
  constructor() {
    super("ARTICLE_CORRECTION_DESCRIPTION_REQUIRED", "Describe what was corrected (10 to 1,000 characters)", {
      correctionDescription: ["required"],
    });
  }
}

export class VideoUrlNotAllowedError extends InvalidInputError {
  constructor(field: string) {
    super("ARTICLE_VIDEO_URL_NOT_ALLOWED", "Video links must be https links to YouTube, X or Instagram", {
      [field]: ["not_allowed"],
    });
  }
}

export class ArticleMediaNotUsableError extends InvalidInputError {
  constructor(field: string, reason: string) {
    super("ARTICLE_MEDIA_NOT_USABLE", "This file can't be used here yet", { [field]: [reason] });
  }
}

export class ArticleSectionNotFoundError extends InvalidInputError {
  constructor() {
    super("ARTICLE_SECTION_NOT_FOUND", "Choose a section that exists", { sectionId: ["not_found"] });
  }
}

export class ArticleTagsNotFoundError extends InvalidInputError {
  constructor(readonly missingIds: readonly string[]) {
    super("ARTICLE_TAGS_NOT_FOUND", "Some tags no longer exist", { tagIds: ["not_found"] });
  }
}

export class ArticleContentInvalidError extends InvalidInputError {
  constructor(field: string, reason: string, message = "Some fields are not valid") {
    super("VALIDATION_FAILED", message, { [field]: [reason] });
  }
}

/** Writers with only editOwn get a 404 for others' articles, so ids aren't confirmed (spec 03 §5). */
export class NotYourArticleError extends ForbiddenError {
  constructor() {
    super("PERMISSION_DENIED", "You can only change your own articles");
  }
}
