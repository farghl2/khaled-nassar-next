import { nameKey } from "@/server/platform/text/normalize-arabic";
import { Section } from "../../domain/section";
import { Tag } from "../../domain/tag";
import { SEED_SECTIONS, SEED_TAGS } from "../development-seed";

describe("development seed data", () => {
  const now = new Date();

  it("is valid for the domain rules", () => {
    SEED_SECTIONS.forEach((seed, index) => expect(() => Section.create({ id: `s${index}`, ...seed, menuPosition: index + 1, now })).not.toThrow());
    SEED_TAGS.forEach((seed, index) => expect(() => Tag.create({ id: `t${index}`, ...seed, now })).not.toThrow());
  });

  it("has no duplicate slugs or names", () => {
    for (const rows of [SEED_SECTIONS, SEED_TAGS]) {
      expect(new Set(rows.map((row) => row.slug)).size).toBe(rows.length);
      expect(new Set(rows.map((row) => nameKey("ar", row.nameAr))).size).toBe(rows.length);
      expect(new Set(rows.map((row) => nameKey("en", row.nameEn))).size).toBe(rows.length);
    }
  });
});
