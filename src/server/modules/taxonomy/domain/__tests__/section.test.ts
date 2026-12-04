import { InvalidSlugError, SectionOrderStaleError } from "../taxonomy-errors";
import { Section } from "../section";

const now = new Date("2026-12-02T10:00:00Z");
const later = new Date("2026-12-02T11:00:00Z");

const economy = (overrides: Partial<Parameters<typeof Section.create>[0]> = {}) =>
  Section.create({ id: "s-1", slug: "economy", nameAr: "اقتصاد", nameEn: "Economy", menuPosition: 1, now, ...overrides });

describe("Section (spec 04 §3.3)", () => {
  it("is created live, with trimmed names, name keys and empty descriptions as null", () => {
    const section = economy({ nameAr: "  الاقتصاد  ", nameEn: " Local   Politics ", descriptionAr: "   " });

    expect(section.props.nameAr).toBe("الاقتصاد");
    expect(section.props.nameEn).toBe("Local Politics");
    expect(section.props.nameArKey).toBe("اقتصاد");
    expect(section.props.nameEnKey).toBe("local politics");
    expect(section.props.descriptionAr).toBeNull();
    expect(section.isLive).toBe(true);
  });

  it("refuses a bad slug", () => {
    expect(() => economy({ slug: "Economy" })).toThrow(InvalidSlugError);
  });

  it.each([
    ["nameAr", "ا"],
    ["nameEn", "E"],
    ["nameEn", "x".repeat(41)],
  ] as const)("refuses %s %j (2 to 40 characters)", (field, value) => {
    expect(() => economy({ [field]: value })).toThrow(expect.objectContaining({ code: "VALIDATION_FAILED", fieldErrors: { [field]: ["length"] } }));
  });

  it("refuses a description over 300 characters", () => {
    expect(() => economy({ descriptionEn: "x".repeat(301) })).toThrow(expect.objectContaining({ fieldErrors: { descriptionEn: ["too_long"] } }));
  });

  it("reports a slug change when updated", () => {
    const section = economy();
    const result = section.update({ slug: "economy-and-money", nameEn: "Economy and money" }, later);

    expect(result.slugChange).toEqual({ from: "economy", to: "economy-and-money" });
    expect(section.props.nameEnKey).toBe("economy and money");
    expect(section.props.updatedAt).toBe(later);
  });

  it("reports no slug change when the slug stays the same", () => {
    expect(economy().update({ slug: "economy", descriptionAr: "وصف" }, later).slugChange).toBeNull();
  });

  it("can't be edited once deleted", () => {
    const section = economy();
    section.markDeleted(later);

    expect(section.isLive).toBe(false);
    expect(section.props.deletedAt).toBe(later);
    expect(() => section.update({ nameEn: "Money" }, later)).toThrow(expect.objectContaining({ code: "SECTION_NOT_FOUND" }));
  });

  it("reorders the live sections to 1…n in the given order", () => {
    const a = economy({ id: "a", slug: "a1", nameAr: "أ أ", nameEn: "Aa", menuPosition: 1 });
    const b = economy({ id: "b", slug: "b1", nameAr: "ب ب", nameEn: "Bb", menuPosition: 2 });
    const c = economy({ id: "c", slug: "c1", nameAr: "ج ج", nameEn: "Cc", menuPosition: 3 });

    Section.reorder([a, b, c], ["c", "a", "b"], later);

    expect([a, b, c].map((s) => s.props.menuPosition)).toEqual([2, 3, 1]);
  });

  it.each([[["a", "b"]], [["a", "b", "c", "d"]], [["a", "a", "b"]]])("refuses an order that isn't exactly the live sections: %j", (ids) => {
    const a = economy({ id: "a", slug: "a1" });
    const b = economy({ id: "b", slug: "b1" });
    const c = economy({ id: "c", slug: "c1" });

    expect(() => Section.reorder([a, b, c], ids, later)).toThrow(SectionOrderStaleError);
  });

  it("updates both names and both descriptions, emptying a description to null", () => {
    const section = economy({ descriptionAr: "وصف قديم" });
    section.update({ nameAr: "الاقتصاد والمال", nameEn: "Money", descriptionAr: " ", descriptionEn: "All about money" }, later);

    expect(section.props.nameArKey).toBe("اقتصاد والمال");
    expect(section.props.descriptionAr).toBeNull();
    expect(section.props.descriptionEn).toBe("All about money");
  });
});
