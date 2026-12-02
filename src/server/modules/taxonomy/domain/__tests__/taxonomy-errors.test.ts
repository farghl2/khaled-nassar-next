import {
  CannotMergeTagError,
  InvalidMoveTargetError,
  InvalidSlugError,
  InvalidWikidataIdError,
  SectionHasArticlesError,
  SectionNameTakenError,
  SectionNotFoundError,
  SectionOrderStaleError,
  SlugReservedError,
  SlugTakenError,
  TagNameTakenError,
  TagNotFoundError,
  TagsNotFoundError,
} from "../taxonomy-errors";

describe("taxonomy errors (spec 04 §3.5)", () => {
  it.each([
    [new SectionNotFoundError(), "not_found", "SECTION_NOT_FOUND", undefined],
    [new TagNotFoundError(), "not_found", "TAG_NOT_FOUND", undefined],
    [new TagsNotFoundError(["x"]), "invalid", "TAGS_NOT_FOUND", { tagIds: ["not_found"] }],
    [new InvalidSlugError(), "invalid", "INVALID_SLUG", { slug: ["invalid"] }],
    [new SlugTakenError(), "conflict", "SLUG_TAKEN", { slug: ["taken"] }],
    [new SlugReservedError(), "conflict", "SLUG_RESERVED", { slug: ["reserved"] }],
    [new SectionNameTakenError("nameAr"), "conflict", "SECTION_NAME_TAKEN", { nameAr: ["taken"] }],
    [new TagNameTakenError("nameEn", "t-1"), "conflict", "TAG_NAME_TAKEN", { nameEn: ["taken"] }],
    [new InvalidWikidataIdError(), "invalid", "INVALID_WIKIDATA_ID", { wikidataId: ["invalid"] }],
    [new SectionHasArticlesError({ total: 3, publishedAr: 2, publishedEn: 0 }), "conflict", "SECTION_HAS_ARTICLES", undefined],
    [new SectionOrderStaleError(), "conflict", "SECTION_ORDER_STALE", undefined],
    [new InvalidMoveTargetError(), "invalid", "INVALID_MOVE_TARGET", { toSectionId: ["invalid"] }],
    [new CannotMergeTagError(), "conflict", "TAG_MERGE_NOT_ALLOWED", undefined],
  ])("%s has its kind, code and field", (error, kind, code, fieldErrors) => {
    expect(error.kind).toBe(kind);
    expect(error.code).toBe(code);
    expect(error.fieldErrors).toEqual(fieldErrors);
  });

  it("carries the data the 409 and 422 bodies need", () => {
    expect(new TagsNotFoundError(["a", "b"]).missingIds).toEqual(["a", "b"]);
    expect(new TagNameTakenError("nameAr", "t-9").existingTagId).toBe("t-9");
    expect(new SectionHasArticlesError({ total: 1, publishedAr: 1, publishedEn: 0 }).counts.total).toBe(1);
  });
});
