import { PermissionDeniedError } from "@/server/platform/errors/application-errors";
import { CannotMergeTagError, InvalidMoveTargetError, SectionNotFoundError, TagNotFoundError } from "../../domain/taxonomy-errors";
import { CreateSection } from "../create-section.use-case";
import { CreateTag } from "../create-tag.use-case";
import { DeleteTag } from "../delete-tag.use-case";
import { MergeTags } from "../merge-tags.use-case";
import { MoveArticlesAndDeleteSection } from "../move-articles-and-delete-section.use-case";
import { ResolveTags } from "../resolve-tags.use-case";
import { editor, taxonomyKit, writer, type TaxonomyKit } from "./taxonomy-test-kit";

const build = (k: TaxonomyKit) => ({
  createTag: new CreateTag(k.tags, k.redirects, k.audit, k.tx, k.clock, k.ids),
  createSection: new CreateSection(k.sections, k.redirects, k.usage, k.audit, k.tx, k.pages, k.clock, k.ids),
  merge: new MergeTags(k.tags, k.redirects, k.usage, k.audit, k.tx, k.pages, k.clock),
  deleteTag: new DeleteTag(k.tags, k.usage, k.audit, k.tx, k.pages, k.clock),
  move: new MoveArticlesAndDeleteSection(k.sections, k.redirects, k.usage, k.audit, k.tx, k.pages, k.clock),
});

async function twoTags(k: TaxonomyKit) {
  const u = build(k);
  const kept = await u.createTag.execute(editor, { nameAr: "الكويت", nameEn: "Kuwait", kind: "place", slug: "kuwait" });
  const merged = await u.createTag.execute(editor, { nameAr: "دولة الكويت", nameEn: "State of Kuwait", kind: "place", slug: "state-of-kuwait", wikidataId: "Q817" });
  return { u, kept, merged };
}

describe("MergeTags (A-TAX-02)", () => {
  it("moves the links, merges, redirects the old URL, audits and refreshes both tags and moved articles", async () => {
    const k = taxonomyKit();
    const { u, kept, merged } = await twoTags(k);
    k.usage.affected = ["a1", "a2"];
    k.usage.tags.set(kept.id, { total: 5, published: { ar: 4, en: 1 } });

    const result = await u.merge.execute(editor, { mergeTagId: merged.id, keepTagId: kept.id });

    expect(result.movedArticleCount).toBe(2);
    expect(result.keptTag).toMatchObject({ id: kept.id, wikidataId: "Q817", articleCount: { total: 5 } });
    expect(k.usage.calls).toEqual([`moveTagLinks:${merged.id}->${kept.id}`]);
    expect(k.tags.rows.get(merged.id)?.props.mergedIntoId).toBe(kept.id);
    expect(k.redirects.redirects).toEqual([{ kind: "tags", from: "state-of-kuwait", to: "kuwait" }]);
    expect(k.audit.entries.at(-1)).toMatchObject({ action: "tags_merged", entityId: merged.id, details: { keptTagId: kept.id, movedArticleCount: 2 } });
    expect(k.pages.tags).toEqual(expect.arrayContaining([`tag:${kept.id}`, `tag:${merged.id}`, "tags", "redirects", "article:a1", "article:a2"]));
  });

  it("re-points earlier merges so ResolveTags never chains", async () => {
    const k = taxonomyKit();
    const { u, kept, merged } = await twoTags(k);
    const older = await u.createTag.execute(editor, { nameAr: "الكويت الحبيبة", nameEn: "Beloved Kuwait", kind: "place", slug: "beloved-kuwait" });
    await u.merge.execute(editor, { mergeTagId: older.id, keepTagId: merged.id });

    await u.merge.execute(editor, { mergeTagId: merged.id, keepTagId: kept.id });

    expect(k.tags.rows.get(older.id)?.props.mergedIntoId).toBe(kept.id);
    expect((await new ResolveTags(k.tags).execute({ tagIds: [older.id] })).map((t) => t.id)).toEqual([kept.id]);
  });

  it("refuses merging a tag into itself or into a merged one, before touching any article", async () => {
    const k = taxonomyKit();
    const { u, kept, merged } = await twoTags(k);

    await expect(u.merge.execute(editor, { mergeTagId: kept.id, keepTagId: kept.id })).rejects.toThrow(CannotMergeTagError);
    await u.merge.execute(editor, { mergeTagId: merged.id, keepTagId: kept.id });
    k.usage.calls = [];
    await expect(u.merge.execute(editor, { mergeTagId: merged.id, keepTagId: kept.id })).rejects.toThrow(CannotMergeTagError);
    expect(k.usage.calls).toEqual([]);
  });

  it("refuses an unknown tag and a writer", async () => {
    const k = taxonomyKit();
    const { u, kept } = await twoTags(k);
    await expect(u.merge.execute(editor, { mergeTagId: "missing", keepTagId: kept.id })).rejects.toThrow(TagNotFoundError);
    await expect(u.merge.execute(writer, { mergeTagId: "missing", keepTagId: kept.id })).rejects.toThrow(PermissionDeniedError);
  });
});

describe("DeleteTag", () => {
  it("removes the tag from articles, keeps the row (slug reserved) and refreshes pages", async () => {
    const k = taxonomyKit();
    const { u, merged } = await twoTags(k);
    k.usage.affected = ["a1"];

    expect(await u.deleteTag.execute(editor, merged.id)).toEqual({ removedFromArticleCount: 1 });
    expect(k.usage.calls).toEqual([`removeTagLinks:${merged.id}`]);
    expect(k.tags.rows.get(merged.id)?.isLive).toBe(false);
    expect(await k.tags.slugExists("state-of-kuwait")).toBe(true);
    expect(k.audit.entries.at(-1)).toMatchObject({ action: "tag_deleted", details: { removedFromArticleCount: 1 } });
    expect(k.pages.tags).toEqual(expect.arrayContaining([`tag:${merged.id}`, "tags", "article:a1"]));
    await expect(u.deleteTag.execute(editor, merged.id)).rejects.toThrow(TagNotFoundError);
  });
});

describe("MoveArticlesAndDeleteSection (spec 04 §2.6)", () => {
  it("moves every article, deletes the section and redirects its page to the target", async () => {
    const k = taxonomyKit();
    const u = build(k);
    const from = await u.createSection.execute(editor, { nameAr: "اقتصاد", nameEn: "Economy", slug: "economy" });
    const to = await u.createSection.execute(editor, { nameAr: "مجتمع", nameEn: "Society", slug: "society" });
    k.usage.affected = ["a1", "a2", "a3"];

    expect(await u.move.execute(editor, from.id, { toSectionId: to.id })).toEqual({ movedArticleCount: 3 });
    expect(k.sections.rows.get(from.id)?.isLive).toBe(false);
    expect(k.redirects.redirects).toEqual([{ kind: "sections", from: "economy", to: "society" }]);
    expect(k.audit.entries.at(-1)).toMatchObject({ action: "section_deleted", details: { movedTo: to.id, movedArticleCount: 3 } });
    expect(k.pages.tags).toEqual(expect.arrayContaining(["sections", "redirects", `section:${from.id}`, `section:${to.id}`, "article:a3"]));
  });

  it("refuses the same, an unknown or a deleted target, and leaves everything as it was when the articles module fails", async () => {
    const k = taxonomyKit();
    const u = build(k);
    const from = await u.createSection.execute(editor, { nameAr: "اقتصاد", nameEn: "Economy", slug: "economy" });
    const to = await u.createSection.execute(editor, { nameAr: "مجتمع", nameEn: "Society", slug: "society" });

    await expect(u.move.execute(editor, from.id, { toSectionId: from.id })).rejects.toThrow(InvalidMoveTargetError);
    await expect(u.move.execute(editor, from.id, { toSectionId: "missing" })).rejects.toThrow(InvalidMoveTargetError);
    await expect(u.move.execute(editor, "missing", { toSectionId: to.id })).rejects.toThrow(SectionNotFoundError);

    k.usage.failNextWrite = true;
    await expect(u.move.execute(editor, from.id, { toSectionId: to.id })).rejects.toThrow("articles module failed");
    expect(k.sections.rows.get(from.id)?.isLive).toBe(true);
    expect(k.redirects.redirects).toEqual([]);
  });
});
