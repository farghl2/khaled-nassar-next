import { InvalidInputError, NotFoundError } from "@/server/platform/errors/application-errors";

/** Spec 11 §3.8. Google problems are not errors: reports answer with a source status instead. */
export class InvalidReportRangeError extends InvalidInputError {
  constructor(fieldErrors: Record<string, string[]>) {
    super("ANALYTICS_RANGE_INVALID", "The report period isn't valid", fieldErrors);
  }
}

export class UnknownReportError extends NotFoundError {
  constructor(report: string) {
    super("ANALYTICS_REPORT_NOT_FOUND", `No report called ${report}`);
  }
}

export class AnalyticsArticleNotFoundError extends NotFoundError {
  constructor() {
    super("ARTICLE_NOT_FOUND", "No published article with this id");
  }
}

export class InvalidFollowerEntryError extends InvalidInputError {
  constructor(fieldErrors: Record<string, string[]>) {
    super("FOLLOWER_ENTRY_INVALID", "The follower counts aren't valid", fieldErrors);
  }
}

export class FollowerCountNotFoundError extends NotFoundError {
  constructor() {
    super("FOLLOWER_COUNT_NOT_FOUND", "No follower count with this id");
  }
}
