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
