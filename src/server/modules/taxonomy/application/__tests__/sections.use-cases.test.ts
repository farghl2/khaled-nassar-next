import { PermissionDeniedError } from "@/server/platform/errors/application-errors";
import {
  SectionHasArticlesError,
  SectionNameTakenError,
  SectionNotFoundError,
  SectionOrderStaleError,
  SlugReservedError,
  SlugTakenError,
} from "../../domain/taxonomy-errors";
import { CheckSlug } from "../check-slug.use-case";
import { CreateSection } from "../create-section.use-case";
import { DeleteSection } from "../delete-section.use-case";
import { GetSection } from "../get-section.use-case";
import { ListSections } from "../list-sections.use-case";
import { ReorderSections } from "../reorder-sections.use-case";
import { UpdateSection } from "../update-section.use-case";
import { analyst, editor, taxonomyKit, writer, type TaxonomyKit } from "./taxonomy-test-kit";

const build = (k: TaxonomyKit) => ({
  list: new ListSections(k.sections, k.usage),
  get: new GetSection(k.sections, k.usage),
  create: new CreateSection(k.sections, k.redirects, k.usage, k.audit, k.tx, k.pages, k.clock, k.ids),
  update: new UpdateSection(k.sections, k.redirects, k.usage, k.audit, k.tx, k.pages, k.clock),
  reorder: new ReorderSections(k.sections, k.usage, k.audit, k.tx, k.pages, k.clock),
  remove: new DeleteSection(k.sections, k.usage, k.audit, k.tx, k.pages, k.clock),
  check: new CheckSlug(k.sections, k.tags, k.redirects),
});

const economy = { nameAr: "اقتصاد", nameEn: "Economy", slug: "economy" };
const politics = { nameAr: "سياسة محلية", nameEn: "Local politics", slug: "local-politics" };

describe("CreateSection", () => {
  it("adds the section last, audits it and refreshes the section list", async () => {
    const k = taxonomyKit();
    const u = build(k);
    await u.create.execute(editor, politics);

    const created = await u.create.execute(editor, { ...economy, descriptionAr: "كل شي عن الاقتصاد" });

    expect(created).toMatchObject({ slug: "economy", menuPosition: 2, descriptionAr: "كل شي عن الاقتصاد", descriptionEn: null });
    expect(created.articleCount).toEqual({ total: 0, publishedAr: 0, publishedEn: 0 });
    expect(k.audit.entries.at(-1)).toMatchObject({ action: "section_created", entityType: "section", entityId: created.id, actorId: "u-editor" });
    expect(k.pages.tags).toContain("sections");
  });

  it("needs the taxonomy permission", async () => {
    await expect(build(taxonomyKit()).create.execute(writer, economy)).rejects.toThrow(PermissionDeniedError);
  });

  it("refuses a slug another section uses, even a deleted one", async () => {
    const k = taxonomyKit();
    const u = build(k);
    const first = await u.create.execute(editor, economy);
    await u.remove.execute(editor, first.id);

    await expect(u.create.execute(editor, { ...politics, slug: "economy" })).rejects.toThrow(SlugTakenError);
  });

  it("refuses a slug that redirects", async () => {
    const k = taxonomyKit();
    await k.redirects.add("sections", "old-economy", "economy");

    await expect(build(k).create.execute(editor, { ...economy, slug: "old-economy" })).rejects.toThrow(SlugReservedError);
  });

  it("refuses a name another live section has, after normalisation", async () => {
    const u = build(taxonomyKit());
    await u.create.execute(editor, economy);

    await expect(u.create.execute(editor, { ...politics, nameAr: "الاقتصاد" })).rejects.toThrow(SectionNameTakenError);
    await expect(u.create.execute(editor, { ...politics, nameEn: "ECONOMY" })).rejects.toMatchObject({ fieldErrors: { nameEn: ["taken"] } });
  });
});

describe("UpdateSection", () => {
  it("changes the slug with redirects and refreshes both pages", async () => {
    const k = taxonomyKit();
    const u = build(k);
    const section = await u.create.execute(editor, economy);

    const updated = await u.update.execute(editor, section.id, { slug: "economy-and-money", nameEn: "Economy and money" });

    expect(updated.slug).toBe("economy-and-money");
    expect(k.redirects.redirects).toEqual([{ kind: "sections", from: "economy", to: "economy-and-money" }]);
    expect(k.audit.entries.at(-1)).toMatchObject({ action: "section_updated", details: { slug: { from: "economy", to: "economy-and-money" } } });
    expect(k.pages.tags).toEqual(expect.arrayContaining(["sections", `section:${section.id}`, "redirects"]));
  });

  it("lets a section take back its own earlier slug", async () => {
    const k = taxonomyKit();
    const u = build(k);
    const section = await u.create.execute(editor, economy);
    await u.update.execute(editor, section.id, { slug: "money" });

    await expect(u.update.execute(editor, section.id, { slug: "economy" })).resolves.toMatchObject({ slug: "economy" });
  });

  it("refuses another section's earlier slug", async () => {
    const k = taxonomyKit();
    const u = build(k);
    const a = await u.create.execute(editor, economy);
    const b = await u.create.execute(editor, politics);
    await u.update.execute(editor, a.id, { slug: "money" });

    await expect(u.update.execute(editor, b.id, { slug: "economy" })).rejects.toThrow(SlugReservedError);
  });

  it("allows keeping its own name and refuses another section's", async () => {
    const u = build(taxonomyKit());
    const a = await u.create.execute(editor, economy);
    await u.create.execute(editor, politics);

    await expect(u.update.execute(editor, a.id, { nameEn: "Economy", descriptionEn: "Money matters" })).resolves.toMatchObject({ descriptionEn: "Money matters" });
    await expect(u.update.execute(editor, a.id, { nameEn: "local politics" })).rejects.toThrow(SectionNameTakenError);
  });

  it("refuses an unknown section and a missing permission", async () => {
    const u = build(taxonomyKit());
    await expect(u.update.execute(editor, "missing", { nameEn: "X y" })).rejects.toThrow(SectionNotFoundError);
    await expect(u.update.execute(writer, "missing", { nameEn: "X y" })).rejects.toThrow(PermissionDeniedError);
  });
});

describe("ReorderSections", () => {
  it("saves positions 1…n and refreshes the list", async () => {
    const k = taxonomyKit();
    const u = build(k);
    const a = await u.create.execute(editor, economy);
    const b = await u.create.execute(editor, politics);

    const result = await u.reorder.execute(editor, { sectionIds: [b.id, a.id] });

    expect(result.map((s) => [s.slug, s.menuPosition])).toEqual([
      ["local-politics", 1],
      ["economy", 2],
    ]);
    expect(k.audit.actions()).toContain("sections_reordered");
  });

  it("refuses a stale list", async () => {
    const u = build(taxonomyKit());
    const a = await u.create.execute(editor, economy);
    await u.create.execute(editor, politics);

    await expect(u.reorder.execute(editor, { sectionIds: [a.id] })).rejects.toThrow(SectionOrderStaleError);
  });
});

describe("DeleteSection", () => {
  it("deletes a section without articles, keeping the row", async () => {
    const k = taxonomyKit();
    const u = build(k);
    const section = await u.create.execute(editor, economy);

    await u.remove.execute(editor, section.id);

    expect(k.sections.rows.get(section.id)?.isLive).toBe(false);
    expect(k.audit.actions()).toContain("section_deleted");
    await expect(u.get.execute(editor, section.id)).rejects.toThrow(SectionNotFoundError);
  });

  it("refuses while any article, even a draft, is in the section", async () => {
    const k = taxonomyKit();
    const u = build(k);
    const section = await u.create.execute(editor, economy);
    k.usage.sections.set(section.id, { total: 1, published: { ar: 0, en: 0 } });

    await expect(u.remove.execute(editor, section.id)).rejects.toThrow(SectionHasArticlesError);
    await expect(u.remove.execute(editor, section.id)).rejects.toMatchObject({ meta: { total: 1, publishedAr: 0, publishedEn: 0 } });
  });
});

describe("ListSections and GetSection", () => {
  it("list live sections in order with article counts, for anyone who writes or views content", async () => {
    const k = taxonomyKit();
    const u = build(k);
    const a = await u.create.execute(editor, economy);
    const gone = await u.create.execute(editor, politics);
    await u.remove.execute(editor, gone.id);
    k.usage.sections.set(a.id, { total: 5, published: { ar: 3, en: 1 } });

    const list = await u.list.execute(writer);

    expect(list.map((s) => s.slug)).toEqual(["economy"]);
    expect(list[0]?.articleCount).toEqual({ total: 5, publishedAr: 3, publishedEn: 1 });
    expect((await u.get.execute(writer, a.id)).articleCount.total).toBe(5);
    await expect(u.list.execute(analyst)).rejects.toThrow(PermissionDeniedError);
  });
});

describe("CheckSlug", () => {
  it("says why a slug can't be used", async () => {
    const k = taxonomyKit();
    const u = build(k);
    const section = await u.create.execute(editor, economy);
    await k.redirects.add("sections", "old-name", "economy");

    expect(await u.check.execute(writer, { kind: "sections", slug: "Bad Slug" })).toEqual({ available: false, reason: "invalid" });
    expect(await u.check.execute(writer, { kind: "sections", slug: "economy" })).toEqual({ available: false, reason: "taken" });
    expect(await u.check.execute(writer, { kind: "sections", slug: "economy", excludeId: section.id })).toEqual({ available: true });
    expect(await u.check.execute(writer, { kind: "sections", slug: "old-name" })).toEqual({ available: false, reason: "reserved" });
    expect(await u.check.execute(writer, { kind: "sections", slug: "old-name", excludeId: section.id })).toEqual({ available: true });
    expect(await u.check.execute(writer, { kind: "tags", slug: "economy" })).toEqual({ available: true });
    await expect(u.check.execute(analyst, { kind: "tags", slug: "economy" })).rejects.toThrow(PermissionDeniedError);
  });
});
