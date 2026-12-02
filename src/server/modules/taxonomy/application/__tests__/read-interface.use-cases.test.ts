import { Section } from "../../domain/section";
import { Tag } from "../../domain/tag";
import { SectionNotFoundError, TagsNotFoundError } from "../../domain/taxonomy-errors";
import { AssertSectionExists } from "../assert-section-exists.use-case";
import { GetSectionBySlug } from "../get-section-by-slug.use-case";
import { GetTagBySlug } from "../get-tag-by-slug.use-case";
import { ListPublicSections } from "../list-public-sections.use-case";
import { ResolveTags } from "../resolve-tags.use-case";
import { InMemoryArticleTaxonomyUsage, InMemorySectionRepository, InMemoryTagRepository } from "./fakes/in-memory-taxonomy";

const now = new Date("2026-12-02T10:00:00Z");

function setup() {
  const sections = new InMemorySectionRepository();
  const tags = new InMemoryTagRepository();
  const usage = new InMemoryArticleTaxonomyUsage();
  const section = (id: string, slug: string, nameEn: string, menuPosition: number) => {
    const s = Section.create({ id, slug, nameAr: `قسم ${nameEn}`, nameEn, menuPosition, now, descriptionEn: `About ${nameEn}` });
    sections.rows.set(id, s);
    return s;
  };
  const tag = (id: string, slug: string, nameEn: string) => {
    const t = Tag.create({ id, slug, nameAr: `وسم ${nameEn}`, nameEn, kind: "place", now });
    tags.rows.set(id, t);
    return t;
  };
  return { sections, tags, usage, section, tag };
}

describe("AssertSectionExists (for spec 03)", () => {
  it("returns the live section", async () => {
    const { sections, section } = setup();
    section("s1", "economy", "Economy", 1);

    await expect(new AssertSectionExists(sections).execute({ sectionId: "s1" })).resolves.toEqual({
      id: "s1",
      slug: "economy",
      nameAr: "قسم Economy",
      nameEn: "Economy",
    });
  });

  it("throws SectionNotFound for an unknown or deleted section", async () => {
    const { sections, section } = setup();
    section("s1", "economy", "Economy", 1).markDeleted(now);

    await expect(new AssertSectionExists(sections).execute({ sectionId: "s1" })).rejects.toThrow(SectionNotFoundError);
    await expect(new AssertSectionExists(sections).execute({ sectionId: "nope" })).rejects.toThrow(SectionNotFoundError);
  });
});

describe("ResolveTags (for spec 03)", () => {
  it("returns the tags in input order without repeats", async () => {
    const { tags, tag } = setup();
    tag("a", "kuwait", "Kuwait");
    tag("b", "gcc", "GCC states");

    const result = await new ResolveTags(tags).execute({ tagIds: ["b", "a", "b"] });

    expect(result.map((t) => t.id)).toEqual(["b", "a"]);
    expect(result[1]).toEqual({ id: "a", slug: "kuwait", kind: "place", nameAr: "وسم Kuwait", nameEn: "Kuwait", wikidataId: null });
  });

  it("returns [] for no ids", async () => {
    await expect(new ResolveTags(setup().tags).execute({ tagIds: [] })).resolves.toEqual([]);
  });

  it("replaces a merged tag with the tag it was merged into, then removes repeats", async () => {
    const { tags, tag } = setup();
    const kept = tag("a", "kuwait", "Kuwait");
    tag("old", "state-of-kuwait", "State of Kuwait").mergeInto(kept, now);

    const result = await new ResolveTags(tags).execute({ tagIds: ["old", "a"] });

    expect(result.map((t) => t.id)).toEqual(["a"]);
  });

  it("lists every unknown or deleted id in one error", async () => {
    const { tags, tag } = setup();
    tag("a", "kuwait", "Kuwait");
    tag("gone", "gone-tag", "Gone tag").markDeleted(now);

    const error = await new ResolveTags(tags).execute({ tagIds: ["a", "gone", "missing"] }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(TagsNotFoundError);
    expect((error as TagsNotFoundError).missingIds).toEqual(["gone", "missing"]);
  });

  it("treats a merged tag whose kept tag was later deleted as missing", async () => {
    const { tags, tag } = setup();
    const kept = tag("a", "kuwait", "Kuwait");
    tag("old", "state-of-kuwait", "State of Kuwait").mergeInto(kept, now);
    kept.markDeleted(now);

    await expect(new ResolveTags(tags).execute({ tagIds: ["old"] })).rejects.toMatchObject({ missingIds: ["old"] });
  });
});

describe("GetSectionBySlug and GetTagBySlug (public pages)", () => {
  it("returns a live section with its descriptions, or null", async () => {
    const { sections, section } = setup();
    section("s1", "economy", "Economy", 1);
    section("s2", "old-section", "Old", 2).markDeleted(now);
    const useCase = new GetSectionBySlug(sections);

    expect(await useCase.execute({ slug: "economy" })).toMatchObject({ id: "s1", descriptionEn: "About Economy", descriptionAr: null });
    expect(await useCase.execute({ slug: "old-section" })).toBeNull();
    expect(await useCase.execute({ slug: "missing" })).toBeNull();
  });

  it("returns a live tag, or null when it is merged, deleted or unknown", async () => {
    const { tags, tag } = setup();
    const kept = tag("a", "kuwait", "Kuwait");
    tag("old", "state-of-kuwait", "State of Kuwait").mergeInto(kept, now);
    const useCase = new GetTagBySlug(tags);

    expect(await useCase.execute({ slug: "kuwait" })).toMatchObject({ id: "a" });
    expect(await useCase.execute({ slug: "state-of-kuwait" })).toBeNull();
    expect(await useCase.execute({ slug: "missing" })).toBeNull();
  });
});

describe("ListPublicSections (menu and home block)", () => {
  it("lists live sections in menu order with whether they have articles in the language", async () => {
    const { sections, usage, section } = setup();
    section("s1", "economy", "Economy", 2);
    section("s2", "local-politics", "Local politics", 1);
    section("s3", "gone", "Gone", 3).markDeleted(now);
    usage.sections.set("s1", { total: 4, published: { ar: 3, en: 0 } });

    const ar = await new ListPublicSections(sections, usage).execute({ language: "ar" });
    const en = await new ListPublicSections(sections, usage).execute({ language: "en" });

    expect(ar.map((s) => [s.slug, s.hasArticles])).toEqual([
      ["local-politics", false],
      ["economy", true],
    ]);
    expect(en.map((s) => s.hasArticles)).toEqual([false, false]);
  });
});
