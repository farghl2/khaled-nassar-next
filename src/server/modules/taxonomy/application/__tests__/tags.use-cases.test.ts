import { PermissionDeniedError } from "@/server/platform/errors/application-errors";
import { SlugReservedError, SlugTakenError, TagNameTakenError, TagNotFoundError } from "../../domain/taxonomy-errors";
import { CreateTag } from "../create-tag.use-case";
import { GetTag } from "../get-tag.use-case";
import { ListTags } from "../list-tags.use-case";
import { SuggestTags } from "../suggest-tags.use-case";
import { UpdateTag } from "../update-tag.use-case";
import { analyst, editor, taxonomyKit, writer, type TaxonomyKit } from "./taxonomy-test-kit";

const build = (k: TaxonomyKit) => ({
  list: new ListTags(k.tags, k.usage),
  suggest: new SuggestTags(k.tags, k.usage),
  get: new GetTag(k.tags, k.usage),
  create: new CreateTag(k.tags, k.redirects, k.audit, k.tx, k.clock, k.ids),
  update: new UpdateTag(k.tags, k.redirects, k.usage, k.audit, k.tx, k.pages, k.clock),
});

const housing = { nameAr: "الإسكان", nameEn: "Housing", kind: "topic" as const, slug: "housing" };
const ministry = { nameAr: "وزارة الإعلام", nameEn: "Ministry of Information", kind: "organisation" as const, slug: "ministry-of-information" };
const kuwait = { nameAr: "الكويت", nameEn: "Kuwait", kind: "place" as const, slug: "kuwait", wikidataId: "Q817" };

describe("CreateTag", () => {
  it("lets a writer add a tag from the editor, audited", async () => {
    const k = taxonomyKit();
    const tag = await build(k).create.execute(writer, housing);

    expect(tag).toMatchObject({ slug: "housing", kind: "topic", nameAr: "الإسكان", articleCount: { total: 0 } });
    expect(k.audit.entries.at(-1)).toMatchObject({ action: "tag_created", entityType: "tag", entityId: tag.id, actorId: "u-writer" });
  });

  it("refuses someone who can't write or manage tags", async () => {
    await expect(build(taxonomyKit()).create.execute(analyst, housing)).rejects.toThrow(PermissionDeniedError);
  });

  it("refuses an exact duplicate in either language and names the existing tag", async () => {
    const u = build(taxonomyKit());
    const existing = await u.create.execute(editor, housing);

    const error = await u.create.execute(editor, { ...ministry, nameAr: "اسكان" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(TagNameTakenError);
    expect((error as TagNameTakenError).meta).toEqual({ existingTag: { id: existing.id, slug: "housing", kind: "topic", nameAr: "الإسكان", nameEn: "Housing" } });
    await expect(u.create.execute(editor, { ...ministry, nameEn: "HOUSING" })).rejects.toMatchObject({ fieldErrors: { nameEn: ["taken"] } });
  });

  it("refuses a slug in use or reserved", async () => {
    const k = taxonomyKit();
    const u = build(k);
    await u.create.execute(editor, housing);
    await k.redirects.add("tags", "old-kuwait", "kuwait");

    await expect(u.create.execute(editor, { ...ministry, slug: "housing" })).rejects.toThrow(SlugTakenError);
    await expect(u.create.execute(editor, { ...kuwait, slug: "old-kuwait" })).rejects.toThrow(SlugReservedError);
  });
});

describe("UpdateTag", () => {
  it("needs taxonomy, redirects a new slug and refreshes the tag's pages", async () => {
    const k = taxonomyKit();
    const u = build(k);
    const tag = await u.create.execute(writer, housing);
    await expect(u.update.execute(writer, tag.id, { nameEn: "Homes" })).rejects.toThrow(PermissionDeniedError);

    const updated = await u.update.execute(editor, tag.id, { slug: "housing-welfare", kind: "organisation", wikidataId: "Q42" });

    expect(updated).toMatchObject({ slug: "housing-welfare", kind: "organisation", wikidataId: "Q42" });
    expect(k.redirects.redirects).toEqual([{ kind: "tags", from: "housing", to: "housing-welfare" }]);
    expect(k.audit.entries.at(-1)).toMatchObject({ action: "tag_updated", details: { slug: { from: "housing", to: "housing-welfare" } } });
    expect(k.pages.tags).toEqual(expect.arrayContaining([`tag:${tag.id}`, "tags", "redirects"]));
  });

  it("refuses another live tag's name and an unknown tag", async () => {
    const u = build(taxonomyKit());
    const a = await u.create.execute(editor, housing);
    await u.create.execute(editor, ministry);

    await expect(u.update.execute(editor, a.id, { nameEn: "ministry of information" })).rejects.toThrow(TagNameTakenError);
    await expect(u.update.execute(editor, "missing", { nameEn: "Xx" })).rejects.toThrow(TagNotFoundError);
  });
});

describe("ListTags and GetTag", () => {
  it("filter by kind and normalised text, sort and page, with counts", async () => {
    const k = taxonomyKit();
    const u = build(k);
    const a = await u.create.execute(editor, housing);
    k.clock.advance(1000);
    await u.create.execute(editor, ministry);
    k.clock.advance(1000);
    const c = await u.create.execute(editor, kuwait);
    k.usage.tags.set(c.id, { total: 9, published: { ar: 7, en: 2 } });
    k.usage.tags.set(a.id, { total: 3, published: { ar: 3, en: 0 } });

    const byName = await u.list.execute(writer, { sort: "name", page: 1, pageSize: 2 });
    expect(byName.items.map((t) => t.slug)).toEqual(["housing", "kuwait"]);
    expect(byName.meta).toEqual({ page: 1, pageSize: 2, total: 3 });

    expect((await u.list.execute(writer, { sort: "newest", page: 1, pageSize: 24 })).items[0]?.slug).toBe("kuwait");
    expect((await u.list.execute(writer, { sort: "mostUsed", page: 1, pageSize: 24 })).items.map((t) => t.slug)).toEqual(["kuwait", "housing", "ministry-of-information"]);
    expect((await u.list.execute(writer, { q: "اسكان", sort: "name", page: 1, pageSize: 24 })).items.map((t) => t.slug)).toEqual(["housing"]);
    expect((await u.list.execute(writer, { kind: "place", sort: "name", page: 1, pageSize: 24 })).items.map((t) => t.slug)).toEqual(["kuwait"]);
    expect((await u.list.execute(writer, { sort: "name", page: 1, pageSize: 500 })).meta.pageSize).toBe(50);

    expect((await u.get.execute(writer, c.id)).articleCount).toEqual({ total: 9, publishedAr: 7, publishedEn: 2 });
    await expect(u.get.execute(writer, "missing")).rejects.toThrow(TagNotFoundError);
    await expect(u.list.execute(analyst, { sort: "name", page: 1, pageSize: 24 })).rejects.toThrow(PermissionDeniedError);
  });
});

describe("SuggestTags (spec 04 §2.7)", () => {
  it("puts word-start matches first, then by usage, never merged or excluded tags", async () => {
    const k = taxonomyKit();
    const u = build(k);
    const a = await u.create.execute(editor, housing);
    const b = await u.create.execute(editor, { nameAr: "إسكان الشباب", nameEn: "Youth housing", kind: "topic", slug: "youth-housing" });
    await u.create.execute(editor, { nameAr: "دعم السكن", nameEn: "Rehousing support", kind: "topic", slug: "rehousing-support" });
    k.usage.tags.set(b.id, { total: 4, published: { ar: 4, en: 0 } });

    const result = await u.suggest.execute(writer, { q: "  الإسكان ", limit: 8 });

    expect(result.map((t) => t.slug)).toEqual(["youth-housing", "housing"]);
    expect(result[0]).toEqual({ id: b.id, slug: "youth-housing", kind: "topic", nameAr: "إسكان الشباب", nameEn: "Youth housing", articleCount: 4 });
    expect((await u.suggest.execute(writer, { q: "hous", limit: 8, excludeIds: [a.id] })).map((t) => t.slug)).toEqual(["youth-housing", "rehousing-support"]);
    expect(await u.suggest.execute(writer, { q: "   ", limit: 8 })).toEqual([]);
    expect(await u.suggest.execute(writer, { q: "hous", limit: 1 })).toHaveLength(1);
    await expect(u.suggest.execute(analyst, { q: "hous", limit: 8 })).rejects.toThrow(PermissionDeniedError);
  });
});
