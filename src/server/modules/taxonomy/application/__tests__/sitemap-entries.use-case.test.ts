import { Section } from "../../domain/section";
import { Tag } from "../../domain/tag";
import { ListTaxonomySitemapEntries } from "../list-taxonomy-sitemap-entries.use-case";
import { taxonomyKit } from "./taxonomy-test-kit";

describe("ListTaxonomySitemapEntries", () => {
  it("lists live sections and tags with articles in the language, with their last publish date", async () => {
    const k = taxonomyKit();
    const now = new Date("2026-12-01T00:00:00Z");
    k.sections.rows.set("s1", Section.create({ id: "s1", slug: "economy", nameAr: "اقتصاد", nameEn: "Economy", menuPosition: 1, now }));
    const gone = Section.create({ id: "s2", slug: "gone", nameAr: "قديم", nameEn: "Old one", menuPosition: 2, now });
    gone.markDeleted(now);
    k.sections.rows.set("s2", gone);
    k.tags.rows.set("t1", Tag.create({ id: "t1", slug: "kuwait", nameAr: "الكويت", nameEn: "Kuwait", now }));
    k.tags.rows.set("t2", Tag.create({ id: "t2", slug: "oil", nameAr: "النفط", nameEn: "Oil", now }));
    k.usage.lastPublished.section.set("s1", new Date("2026-12-02T08:00:00Z"));
    k.usage.lastPublished.section.set("s2", new Date("2026-11-02T08:00:00Z"));
    k.usage.lastPublished.tag.set("t1", new Date("2026-12-01T09:00:00Z"));

    const entries = await new ListTaxonomySitemapEntries(k.sections, k.tags, k.usage).execute({ language: "en" });

    expect(entries).toEqual([
      { path: "/en/sections/economy", lastModified: new Date("2026-12-02T08:00:00Z") },
      { path: "/en/tags/kuwait", lastModified: new Date("2026-12-01T09:00:00Z") },
    ]);
  });
});
