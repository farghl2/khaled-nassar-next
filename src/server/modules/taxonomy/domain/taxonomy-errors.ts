import { ConflictError, InvalidInputError, NotFoundError } from "@/server/platform/errors/application-errors";

/** Domain errors of the taxonomy module (spec 04 §3.5). platform/http maps each kind to its status. */

export class SectionNotFoundError extends NotFoundError {
  constructor() {
    super("SECTION_NOT_FOUND", "Section not found");
  }
}

export class TagNotFoundError extends NotFoundError {
  constructor() {
    super("TAG_NOT_FOUND", "Tag not found");
  }
}

export class TagsNotFoundError extends InvalidInputError {
  constructor(readonly missingIds: readonly string[]) {
    super("TAGS_NOT_FOUND", `Unknown or deleted tags: ${missingIds.join(", ")}`, { tagIds: ["not_found"] });
    this.meta = { missingIds: [...missingIds] };
  }
}

export class InvalidSlugError extends InvalidInputError {
  constructor() {
    super("INVALID_SLUG", "Use lowercase English letters, digits and single hyphens (2 to 80 characters)", { slug: ["invalid"] });
  }
}

export class SlugTakenError extends ConflictError {
  constructor() {
    super("SLUG_TAKEN", "This slug is already used", { slug: ["taken"] });
  }
}

export class SlugReservedError extends ConflictError {
  constructor() {
    super("SLUG_RESERVED", "This slug was used before and now redirects", { slug: ["reserved"] });
  }
}

export class SectionNameTakenError extends ConflictError {
  constructor(field: "nameAr" | "nameEn") {
    super("SECTION_NAME_TAKEN", "Another section has this name", { [field]: ["taken"] });
  }
}

/** The live tag that already has a name, so the picker can offer it instead (spec 04 §2.7). */
export type ExistingTagSummary = { id: string; slug: string; kind: string; nameAr: string; nameEn: string };

export class TagNameTakenError extends ConflictError {
  constructor(
    field: "nameAr" | "nameEn",
    readonly existingTag: ExistingTagSummary,
  ) {
    super("TAG_NAME_TAKEN", "A tag with this name already exists", { [field]: ["taken"] });
    this.meta = { existingTag };
  }
}

export class InvalidWikidataIdError extends InvalidInputError {
  constructor() {
    super("INVALID_WIKIDATA_ID", "A Wikidata id looks like Q1234", { wikidataId: ["invalid"] });
  }
}

export class SectionHasArticlesError extends ConflictError {
  constructor(readonly counts: { total: number; publishedAr: number; publishedEn: number }) {
    super("SECTION_HAS_ARTICLES", "Move this section's articles to another section first");
    this.meta = { ...counts };
  }
}

export class SectionOrderStaleError extends ConflictError {
  constructor() {
    super("SECTION_ORDER_STALE", "The sections changed meanwhile; reload and try again");
  }
}

export class InvalidMoveTargetError extends InvalidInputError {
  constructor() {
    super("INVALID_MOVE_TARGET", "Choose another live section", { toSectionId: ["invalid"] });
  }
}

export class CannotMergeTagError extends ConflictError {
  constructor() {
    super("TAG_MERGE_NOT_ALLOWED", "Only two different live tags can be merged");
  }
}

export function fieldInvalid(field: string, reason: string, message: string): InvalidInputError {
  return new InvalidInputError("VALIDATION_FAILED", message, { [field]: [reason] });
}
