import { CannotMergeTagError, InvalidWikidataIdError } from "../taxonomy-errors";
import { Tag } from "../tag";

const now = new Date("2026-12-02T10:00:00Z");
const later = new Date("2026-12-02T11:00:00Z");

const tag = (overrides: Partial<Parameters<typeof Tag.create>[0]> = {}) =>
  Tag.create({ id: "t-1", slug: "housing", nameAr: "الإسكان", nameEn: "Housing", now, ...overrides });

describe("Tag (spec 04 §3.4)", () => {
  it("defaults to the topic kind and builds its search text from name keys and slug", () => {
    const housing = tag();

    expect(housing.props.kind).toBe("topic");
    expect(housing.props.searchText).toBe("اسكان housing housing");
    expect(housing.isLive).toBe(true);
  });

  it("allows names up to 60 characters", () => {
    expect(() => tag({ nameEn: "x".repeat(60) })).not.toThrow();
    expect(() => tag({ nameEn: "x".repeat(61) })).toThrow(expect.objectContaining({ fieldErrors: { nameEn: ["length"] } }));
  });

  it.each(["Q42", "Q1234567890"])("accepts the Wikidata id %s", (wikidataId) => {
    expect(tag({ wikidataId }).props.wikidataId).toBe(wikidataId);
  });

  it.each(["Q0", "42", "q42", "Q12345678901"])("refuses the Wikidata id %s", (wikidataId) => {
    expect(() => tag({ wikidataId })).toThrow(InvalidWikidataIdError);
  });

  it("treats an empty Wikidata id as none", () => {
    expect(tag({ wikidataId: " " }).props.wikidataId).toBeNull();
  });

  it("merges into another live tag, copying the Wikidata id only when the kept tag has none", () => {
    const kept = tag({ id: "keep", slug: "kuwait", nameAr: "الكويت", nameEn: "Kuwait", kind: "place" });
    const merged = tag({ id: "old", slug: "state-of-kuwait", nameAr: "دولة الكويت", nameEn: "State of Kuwait", wikidataId: "Q817" });

    merged.mergeInto(kept, later);

    expect(merged.props.mergedIntoId).toBe("keep");
    expect(merged.props.mergedAt).toBe(later);
    expect(merged.isLive).toBe(false);
    expect(kept.props.wikidataId).toBe("Q817");
  });

  it("keeps the kept tag's own Wikidata id", () => {
    const kept = tag({ id: "keep", slug: "kuwait", wikidataId: "Q817" });
    tag({ id: "old", slug: "kwt", nameAr: "كويت ستي", nameEn: "Kuwait City", wikidataId: "Q35178" }).mergeInto(kept, later);

    expect(kept.props.wikidataId).toBe("Q817");
  });

  it("refuses to merge a tag into itself, or a tag that is merged or deleted", () => {
    const a = tag({ id: "a", slug: "a1" });
    const b = tag({ id: "b", slug: "b1", nameAr: "باء", nameEn: "B tag" });
    const c = tag({ id: "c", slug: "c1", nameAr: "جيم", nameEn: "C tag" });
    expect(() => a.mergeInto(a, later)).toThrow(CannotMergeTagError);

    b.markDeleted(later);
    expect(() => b.mergeInto(a, later)).toThrow(CannotMergeTagError);
    expect(() => a.mergeInto(b, later)).toThrow(CannotMergeTagError);

    c.mergeInto(a, later);
    expect(() => c.mergeInto(a, later)).toThrow(CannotMergeTagError);
  });

  it("updates kind and names and reports a slug change", () => {
    const housing = tag();
    const result = housing.update({ kind: "organisation", slug: "housing-welfare", nameEn: "Housing welfare" }, later);

    expect(result.slugChange).toEqual({ from: "housing", to: "housing-welfare" });
    expect(housing.props.kind).toBe("organisation");
    expect(housing.props.searchText).toBe("اسكان housing welfare housing-welfare");
  });

  it("updates the Arabic name and the Wikidata id, and clears it with an empty value", () => {
    const housing = tag({ wikidataId: "Q42" });
    housing.update({ nameAr: "السكن" }, later);
    expect(housing.props.nameArKey).toBe("سكن");

    housing.update({ wikidataId: "" }, later);
    expect(housing.props.wikidataId).toBeNull();
  });

  it("can't be edited or deleted again once deleted or merged", () => {
    const gone = tag();
    gone.markDeleted(later);

    expect(() => gone.update({ nameEn: "Homes" }, later)).toThrow(expect.objectContaining({ code: "TAG_NOT_FOUND" }));
    expect(() => gone.markDeleted(later)).toThrow(expect.objectContaining({ code: "TAG_NOT_FOUND" }));
  });
});
