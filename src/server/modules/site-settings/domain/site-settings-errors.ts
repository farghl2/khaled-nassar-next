import { ConflictError, InvalidInputError, NotFoundError } from "@/server/platform/errors/application-errors";

/** Domain errors of the site-settings module (spec 08 §3.8). platform/http maps each kind to its status. */

export class SettingsGroupNotFoundError extends NotFoundError {
  constructor() {
    super("SETTINGS_GROUP_NOT_FOUND", "No settings group with this key");
  }
}

/** Someone saved the group after this person loaded it (spec 08 §2.3). */
export class SettingsChangedError extends ConflictError {
  constructor() {
    super("SETTINGS_CHANGED", "Someone else saved this group. Reload to see their changes.");
  }
}

export class BrandColourLowContrastError extends InvalidInputError {
  constructor(ratios: { onColour: number; onBackground: number }) {
    super("BRAND_COLOUR_LOW_CONTRAST", "White text on this colour, or this colour as text, is under 4.5:1", { brandColour: ["low_contrast"] });
    this.meta = { ...ratios };
  }
}

/** A placeholder the template doesn't support, e.g. `{month}` in the copyright line. */
export class TemplatePlaceholderInvalidError extends InvalidInputError {
  constructor(field: string, allowed: readonly string[]) {
    super("TEMPLATE_PLACEHOLDER_INVALID", `Only these placeholders are allowed: ${allowed.map((name) => `{${name}}`).join(", ")}`, { [field]: ["placeholder"] });
  }
}

/** A title template without `{title}` once, with another placeholder, or too long (spec 08 §3.1). */
export class TitleTemplateInvalidError extends InvalidInputError {
  constructor(language: "ar" | "en", problem: string) {
    super("TITLE_TEMPLATE_INVALID", "Use {title} once, no other placeholder, and at most 80 characters of your own", { titleTemplate: [problem === "too_long" ? "too_long" : "placeholder"] });
    this.meta = { language, problem };
  }
}

/** Hiding the site from search needs the site name typed exactly (F-J32). */
export class ConfirmationMismatchError extends InvalidInputError {
  constructor() {
    super("CONFIRMATION_MISMATCH", "Type the site name exactly to confirm", { confirmation: ["mismatch"] });
  }
}

/** A media item, page or section the value points to can't be used. */
export class SettingsReferenceInvalidError extends InvalidInputError {
  constructor(field: string, reason: string) {
    super("SETTINGS_REFERENCE_INVALID", "Choose an item that exists and is ready", { [field]: [reason] });
  }
}

export class SettingsHistoryEntryNotFoundError extends NotFoundError {
  constructor() {
    super("SETTINGS_HISTORY_NOT_FOUND", "No history entry with this id");
  }
}

/** The restored value fails today's rules (e.g. the old logo was deleted). Nothing changes. */
export class RestoreInvalidError extends ConflictError {
  constructor(fieldErrors: Record<string, string[]>, reason: string) {
    super("SETTINGS_RESTORE_INVALID", `This change can't be restored: ${reason}`, fieldErrors);
  }
}

/** A menu that repeats a built-in item, has a non-https link, or more than 12 items (spec 08 §3.1). */
export class InvalidMenuError extends InvalidInputError {
  constructor(reason: string) {
    super("INVALID_MENU", `The menu can't be saved: ${reason}`, { items: ["invalid"] });
  }
}

/** A home layout that leaves out or repeats a block (spec 08 §3.1). */
export class InvalidHomeLayoutError extends InvalidInputError {
  constructor() {
    super("INVALID_HOME_LAYOUT", "Every home block must be listed exactly once", { blocks: ["invalid"] });
  }
}

/** An experience or award year after this year, or an end before its start (spec 08 §3.1, About). */
export class InvalidYearsError extends InvalidInputError {
  constructor(field: "experience" | "awards") {
    super("INVALID_YEARS", "Years must not be in the future, and an end year can't come before its start", { [field]: ["invalid_years"] });
  }
}

/** The intro video must be a YouTube or Vimeo video link (spec 08 §3.1, About). */
export class VideoHostNotAllowedError extends InvalidInputError {
  constructor() {
    super("VIDEO_HOST_NOT_ALLOWED", "Use a YouTube or Vimeo video link", { introVideoUrl: ["host_not_allowed"] });
  }
}

export class PageNotFoundError extends NotFoundError {
  constructor() {
    super("PAGE_NOT_FOUND", "No page with this id");
  }
}

export class PageRevisionNotFoundError extends NotFoundError {
  constructor() {
    super("PAGE_REVISION_NOT_FOUND", "No revision with this id for this page");
  }
}

export class PageSlugInvalidError extends InvalidInputError {
  constructor() {
    super("PAGE_SLUG_INVALID", "Use lowercase English letters, digits and single hyphens (2 to 80 characters)", { slug: ["invalid"] });
  }
}

/** Another page has (or had) this slug: page slugs stay reserved, deleted pages included (§3.3). */
export class PageSlugTakenError extends ConflictError {
  constructor() {
    super("PAGE_SLUG_TAKEN", "Another page uses this address", { slug: ["taken"] });
  }
}

/** The address is a site route, or an old address that now redirects (§2.7). */
export class SlugReservedError extends ConflictError {
  constructor() {
    super("SLUG_RESERVED", "This address is used by the site or redirects somewhere", { slug: ["reserved"] });
  }
}

/** Editorial, corrections and privacy pages can't be deleted or unpublished; only custom pages are deleted (§2.8). */
export class PageRequiredError extends ConflictError {
  constructor() {
    super("PAGE_REQUIRED", "This page is required: it can't be deleted or unpublished");
  }
}

/** Publishing needs both titles and both bodies (§2.8 A). */
export class PageIncompleteError extends InvalidInputError {
  constructor(missing: readonly string[]) {
    super("PAGE_INCOMPLETE", "Fill in the title and text in both languages before publishing", Object.fromEntries(missing.map((field) => [field, ["required"]])));
  }
}

/** A block a page body can't hold, or a link that isn't https, mailto or a site path (§2.9, §3.3). */
export class PageBlockNotAllowedError extends InvalidInputError {
  constructor(field: "bodyAr" | "bodyEn", what: string) {
    super("PAGE_BLOCK_NOT_ALLOWED", `Pages can't hold this: ${what}`, { [field]: [what === "link" ? "link" : "block"] });
  }
}

/** Not a service account key file (spec 08 §3.8). */
export class GoogleKeyInvalidError extends InvalidInputError {
  constructor() {
    super("GOOGLE_KEY_INVALID", "This isn't a Google service account key file (JSON with type service_account)", { key: ["invalid"] });
  }
}

/** A replacement key failed "Test connection": the old key is kept (spec 08 §2.14). */
export class GoogleKeyRejectedError extends InvalidInputError {
  constructor(readonly result: unknown) {
    super("GOOGLE_KEY_REJECTED", "The new key failed the connection test, so the old key is kept", { key: ["rejected"] });
    this.meta = { result };
  }
}

/** "Test connection" without the Property ID, the Search Console site or a key. */
export class GoogleNotConfiguredError extends ConflictError {
  constructor(readonly missing: readonly string[]) {
    super("GOOGLE_NOT_CONFIGURED", `Add before testing: ${missing.join(", ")}`);
    this.meta = { missing };
  }
}
