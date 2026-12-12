import { beforeEach, describe, expect, it } from "vitest";
import { MovableClock, PassThroughTransactionRunner, RecordingAuditLog, RecordingPageRevalidator, SequentialIds } from "@/server/platform/testing/fakes";
import { Page, type PageBlock } from "../../domain/page";
import { CreatePage, DeletePage, GetPage, ListPageRevisions, ListPages, PublishPage, RestorePageRevision, UnpublishPage, UpdatePageDraft } from "../pages.use-cases";
import { GetPublishedPage, ListPublishedPages } from "../public-pages.use-cases";
import { ListSettingsHistory } from "../history.use-cases";
import { SeedBuiltInPages } from "../seed-built-in-pages.use-case";
import { FakeStaffNames, InMemorySettingChanges } from "./fakes/in-memory-site-settings";
import { FakePageRedirects, InMemoryPageRevisions, InMemoryPages } from "./fakes/in-memory-pages";
import { actorWith, owner, socialOnly } from "./site-settings-test-kit";

const text = (value: string): PageBlock[] => [{ type: "paragraph", content: [{ text: value }] }];
const full = { titleAr: "عن الموقع", titleEn: "About the site", bodyAr: text("نص"), bodyEn: text("Text") };

function kit() {
  const pages = new InMemoryPages();
  const revisions = new InMemoryPageRevisions();
  const redirects = new FakePageRedirects();
  const revalidator = new RecordingPageRevalidator();
  const audit = new RecordingAuditLog();
  const clock = new MovableClock(new Date("2026-12-12T10:00:00Z"));
  const ids = new SequentialIds();
  const deps = [pages, revisions, redirects, revalidator, audit, new PassThroughTransactionRunner(), clock, ids] as const;
  return {
    pages,
    revisions,
    redirects,
    revalidator,
    audit,
    clock,
    list: new ListPages(pages),
    get: new GetPage(pages, revisions),
    create: new CreatePage(...deps),
    update: new UpdatePageDraft(...deps),
    publish: new PublishPage(...deps),
    unpublish: new UnpublishPage(...deps),
    remove: new DeletePage(...deps),
    listRevisions: new ListPageRevisions(pages, revisions),
    restore: new RestorePageRevision(...deps),
    publicPage: new GetPublishedPage(pages),
    published: new ListPublishedPages(pages),
  };
}

describe("page use cases", () => {
  let k: ReturnType<typeof kit>;
  beforeEach(() => {
    k = kit();
  });

  async function publishedCustom(slug = "about-site") {
    const page = await k.create.execute(owner, { titleAr: "عن الموقع", titleEn: "About the site", slug });
    await k.update.execute(owner, page.id, full);
    return k.publish.execute(owner, page.id);
  }

  it("needs the sitePages permission", async () => {
    await expect(k.list.execute(socialOnly)).rejects.toMatchObject({ code: "PERMISSION_DENIED" });
    await expect(k.create.execute(socialOnly, { titleAr: "a", titleEn: "b", slug: "x-page" })).rejects.toMatchObject({ code: "PERMISSION_DENIED" });
  });

  it("creates a custom draft and audits it", async () => {
    const page = await k.create.execute(owner, { titleAr: "صفحة", titleEn: "Page", slug: "new-page" });
    expect(page).toMatchObject({ kind: "custom", status: "draft", slug: "new-page", published: null });
    expect(k.audit.entries.map((entry) => entry.action)).toEqual(["page_created"]);
  });

  it("refuses a slug another page has, a site route or an old redirecting address", async () => {
    await k.create.execute(owner, { titleAr: "a", titleEn: "a", slug: "taken" });
    await expect(k.create.execute(owner, { titleAr: "b", titleEn: "b", slug: "taken" })).rejects.toMatchObject({ code: "PAGE_SLUG_TAKEN" });
    await expect(k.create.execute(owner, { titleAr: "b", titleEn: "b", slug: "articles" })).rejects.toMatchObject({ code: "SLUG_RESERVED" });
    k.redirects.reserved.set("moved", "elsewhere");
    await expect(k.create.execute(owner, { titleAr: "b", titleEn: "b", slug: "moved" })).rejects.toMatchObject({ code: "SLUG_RESERVED" });
  });

  it("keeps a deleted page's slug reserved", async () => {
    const page = await k.create.execute(owner, { titleAr: "a", titleEn: "a", slug: "gone" });
    await k.remove.execute(owner, page.id);
    await expect(k.create.execute(owner, { titleAr: "b", titleEn: "b", slug: "gone" })).rejects.toMatchObject({ code: "PAGE_SLUG_TAKEN" });
  });

  it("saves a draft without changing what readers see", async () => {
    const page = await publishedCustom();
    await k.update.execute(owner, page.id, { titleEn: "Changed" });
    const shown = await k.publicPage.execute({ language: "en", slug: "about-site" });
    expect(shown?.title).toBe("About the site");
    expect((await k.get.execute(owner, page.id)).hasUnpublishedChanges).toBe(true);
  });

  it("publishes: revision, audit, page and list tags refreshed", async () => {
    const page = await publishedCustom();
    expect(page.status).toBe("published");
    expect(k.revisions.entries.map((entry) => entry.action)).toEqual(["published"]);
    expect(k.revalidator.tags.slice(-2)).toEqual([`page:${page.id}`, "pages"]);
    expect((await k.published.execute()).map((link) => link.slug)).toEqual(["about-site"]);
  });

  it("refuses to publish with one language empty", async () => {
    const page = await k.create.execute(owner, { titleAr: "a", titleEn: "", slug: "half" });
    await k.update.execute(owner, page.id, { bodyAr: text("نص") });
    await expect(k.publish.execute(owner, page.id)).rejects.toMatchObject({ code: "PAGE_INCOMPLETE" });
    expect(k.revisions.entries).toHaveLength(0);
  });

  it("re-publishing with a new slug adds the redirect for both languages", async () => {
    const page = await publishedCustom("first-slug");
    await k.update.execute(owner, page.id, { slug: "second-slug" });
    expect(k.redirects.added).toEqual([]);
    await k.publish.execute(owner, page.id);
    expect(k.redirects.added).toEqual([{ oldSlug: "first-slug", newSlug: "second-slug" }]);
    expect(await k.publicPage.execute({ language: "ar", slug: "second-slug" })).not.toBeNull();
    expect(await k.publicPage.execute({ language: "ar", slug: "first-slug" })).toBeNull();
  });

  it("unpublishes a custom page: readers get nothing", async () => {
    const page = await publishedCustom();
    await k.unpublish.execute(owner, page.id);
    expect(await k.publicPage.execute({ language: "ar", slug: "about-site" })).toBeNull();
    expect(k.revisions.entries.map((entry) => entry.action)).toEqual(["published", "unpublished"]);
  });

  it("refuses to unpublish or delete a required page", async () => {
    const page = Page.seedBuiltIn({ id: "privacy-id", kind: "privacy", content: full, now: k.clock.now() });
    page.publish("u", k.clock.now());
    await k.pages.save(page);
    await expect(k.unpublish.execute(owner, "privacy-id")).rejects.toMatchObject({ code: "PAGE_REQUIRED" });
    await expect(k.remove.execute(owner, "privacy-id")).rejects.toMatchObject({ code: "PAGE_REQUIRED" });
  });

  it("returns null for drafts", async () => {
    await k.create.execute(owner, { titleAr: "a", titleEn: "a", slug: "draft-page" });
    expect(await k.publicPage.execute({ language: "ar", slug: "draft-page" })).toBeNull();
  });

  it("restores a revision and republishes it", async () => {
    const page = await publishedCustom();
    const [good] = (await k.listRevisions.execute(owner, page.id, { page: 1, pageSize: 10 })).items;
    await k.update.execute(owner, page.id, { titleEn: "Bad title" });
    await k.publish.execute(owner, page.id);
    const restored = await k.restore.execute(owner, page.id, good!.id);
    expect(restored.published?.titleEn).toBe("About the site");
    expect(k.revisions.entries.map((entry) => entry.action)).toEqual(["published", "published", "restored"]);
    expect(k.revalidator.tags.slice(-2)).toEqual([`page:${page.id}`, "pages"]);
  });

  it("answers 404 for a revision of another page", async () => {
    const a = await publishedCustom("page-a");
    const b = await publishedCustom("page-b");
    const [revision] = (await k.listRevisions.execute(owner, a.id, { page: 1, pageSize: 10 })).items;
    await expect(k.restore.execute(owner, b.id, revision!.id)).rejects.toMatchObject({ code: "PAGE_REVISION_NOT_FOUND" });
  });

  it("lists built-in pages first", async () => {
    await k.create.execute(owner, { titleAr: "ب", titleEn: "b", slug: "custom-b" });
    await k.pages.save(Page.seedBuiltIn({ id: "editorial-id", kind: "editorial", content: full, now: k.clock.now() }));
    expect((await k.list.execute(actorWith(["sitePages"]))).map((row) => row.kind)).toEqual(["editorial", "custom"]);
  });
});

describe("change history with page events (§3.2)", () => {
  it("merges page publishes with settings changes for actors with sitePages, newest first", async () => {
    const k = kit();
    const changes = new InMemorySettingChanges();
    await changes.append({ id: "c1", settingKey: "social", changedPaths: ["accounts"], before: {}, after: {}, version: 1, restoredFromId: null, changedBy: "u-owner", createdAt: new Date("2026-12-11T10:00:00Z") });
    const page = await k.create.execute(owner, { titleAr: "عن الموقع", titleEn: "About the site", slug: "about-site" });
    await k.update.execute(owner, page.id, full);
    await k.publish.execute(owner, page.id);
    const history = new ListSettingsHistory(changes, new FakeStaffNames(), k.revisions);

    const all = await history.execute(owner, { page: 1, pageSize: 10 });
    expect(all.items.map((item) => item.settingKey)).toEqual(["pages", "social"]);
    expect(all.items[0]).toMatchObject({ label: "نشر: عن الموقع", page: { pageId: page.id, action: "published" } });
    expect(all.meta.total).toBe(2);

    expect((await history.execute(owner, { key: "pages", page: 1, pageSize: 10 })).items).toHaveLength(1);
    expect((await history.execute(socialOnly, { page: 1, pageSize: 10 })).items.map((item) => item.settingKey)).toEqual(["social"]);
  });
});

describe("SeedBuiltInPages (spec 08 §6)", () => {
  it("adds the missing built-in pages as drafts once, required ones flagged", async () => {
    const k = kit();
    const seed = new SeedBuiltInPages(k.pages, new SequentialIds(), k.clock);
    expect(await seed.execute()).toEqual(["editorial", "corrections", "privacy", "contact", "credits"]);
    expect(await seed.execute()).toEqual([]);
    const pages = await k.pages.listLive();
    expect(pages.every((page) => page.props.status === "draft")).toBe(true);
    expect(pages.filter((page) => page.props.isRequired).map((page) => page.props.slug).sort()).toEqual(["corrections-policy", "editorial-policy", "privacy"]);
  });
});
