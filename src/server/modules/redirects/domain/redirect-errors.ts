import { ConflictError, InvalidInputError, NotFoundError } from "@/server/platform/errors/application-errors";

/** Errors of manual redirect editing (spec 08 §3.5, §3.8). */

export class RedirectNotFoundError extends NotFoundError {
  constructor() {
    super("REDIRECT_NOT_FOUND", "No redirect with this id");
  }
}

export class RedirectDuplicateError extends ConflictError {
  constructor() {
    super("REDIRECT_DUPLICATE", "This old link already redirects somewhere", { fromPath: ["duplicate"] });
  }
}

/** The new link leads back to the old one, directly or through other redirects. */
export class RedirectLoopError extends InvalidInputError {
  constructor() {
    super("REDIRECT_LOOP", "This redirect would lead back to itself", { toPath: ["loop"] });
  }
}

/** A redirect from a page that still works would never be used. */
export class RedirectShadowsLivePageError extends InvalidInputError {
  constructor() {
    super("REDIRECT_SHADOWS_LIVE_PAGE", "This old link still opens a page; a redirect from it would never be used", { fromPath: ["live_page"] });
  }
}

export class RedirectPathInvalidError extends InvalidInputError {
  constructor(field: "fromPath" | "toPath") {
    super(
      "REDIRECT_PATH_INVALID",
      field === "fromPath" ? "Start the old link with /ar/ or /en/" : "Start the new link with /ar/ or /en/, or use a full https:// link",
      { [field]: ["invalid"] },
    );
  }
}
