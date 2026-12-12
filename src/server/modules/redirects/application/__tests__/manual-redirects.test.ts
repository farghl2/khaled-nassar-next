import { PermissionDeniedError } from "@/server/platform/errors/application-errors";
import type { Actor } from "@/server/platform/permissions/actor";
import { PassThroughTransactionRunner, RecordingAuditLog, RecordingPageRevalidator, SequentialIds } from "@/server/platform/testing/fakes";
import { normaliseFromPath, normaliseToPath } from "../../domain/manual-redirect";
import { RedirectDuplicateError, RedirectLoopError, RedirectNotFoundError, RedirectPathInvalidError, RedirectShadowsLivePageError } from "../../domain/redirect-errors";
import { AddSlugRedirect } from "../add-slug-redirect.use-case";
import { AddManualRedirect, DeleteRedirect, ListRedirects, UpdateRedirect } from "../manual-redirects.use-cases";
import { InMemoryRedirectRepository } from "./fakes/in-memory-redirect-repository";

const actor = (permissions: string[]): Actor => ({ id: "u1", name: "T", email: "t@example.com", roleKey: "custom", roleName: { ar: "", en: "" }, isOwner: false, permissions: new Set(permissions) as Actor["permissions"], dashboardLanguage: "ar" });
const seo = actor(["siteSeo"]);

function setup(live: string[] = []) {
  const repo = new InMemoryRedirectRepository();
  const revalidator = new RecordingPageRevalidator();
  const audit = new RecordingAuditLog();
  const tx = new PassThroughTransactionRunner();
  const ids = new SequentialIds();
  const livePages = { isLive: async (path: string) => live.includes(path) };
  return {
    repo,
    revalidator,
    audit,
    add: new AddManualRedirect(repo, livePages, revalidator, audit, tx, ids),
    update: new UpdateRedirect(repo, revalidator, audit, tx),
    remove: new DeleteRedirect(repo, revalidator, audit, tx),
    list: new ListRedirects(repo),
    slug: new AddSlugRedirect(repo, ids),
  };
}
const pairs = (repo: InMemoryRedirectRepository) => [...repo.rows.values()].map((row) => `${row.fromPath} -> ${row.toPath}`).sort();

describe("redirect paths (spec 08 §3.5)", () => {
  it("keeps the path of an old link: no query, fragment or trailing slash", () => {
    expect(normaliseFromPath(" /ar/old-page/?utm=1#top ")).toBe("/ar/old-page");
    expect(normaliseFromPath("/en/حملة")).toBe("/en/%D8%AD%D9%85%D9%84%D8%A9");
  });

  it("refuses old links outside /ar/ and /en/, and the language homes", () => {
    for (const bad of ["/fr/x", "ar/x", "//evil.com/x", "/ar", "/en/", "https://example.com/ar/x"]) expect(() => normaliseFromPath(bad)).toThrow(RedirectPathInvalidError);
  });

  it("accepts a site path (with its query) or a full https link as the target", () => {
    expect(normaliseToPath("/ar/new?x=1")).toBe("/ar/new?x=1");
    expect(normaliseToPath("/en")).toBe("/en");
    expect(normaliseToPath("https://example.org/page")).toBe("https://example.org/page");
    for (const bad of ["http://example.org", "/de/x", "//evil.com", "javascript:alert(1)"]) expect(() => normaliseToPath(bad)).toThrow(RedirectPathInvalidError);
  });
});

describe("AddManualRedirect", () => {
  it("adds a manual redirect, audits it and refreshes the redirects tag", async () => {
    const s = setup();
    const view = await s.add.execute(seo, { fromPath: "/ar/old", toPath: "/ar/new" });
    expect(view).toMatchObject({ fromPath: "/ar/old", toPath: "/ar/new", isAutomatic: false });
    expect(s.audit.entries.at(-1)).toMatchObject({ action: "redirect_added" });
    expect(s.revalidator.tags).toEqual(["redirects"]);
  });

  it("refuses a duplicate old link", async () => {
    const s = setup();
    await s.add.execute(seo, { fromPath: "/ar/old", toPath: "/ar/new" });
    await expect(s.add.execute(seo, { fromPath: "/ar/old/", toPath: "/ar/other" })).rejects.toBeInstanceOf(RedirectDuplicateError);
  });

  it("refuses a redirect to itself and loops through a chain", async () => {
    const s = setup();
    await expect(s.add.execute(seo, { fromPath: "/ar/a", toPath: "/ar/a?x=1" })).rejects.toBeInstanceOf(RedirectLoopError);
    await s.add.execute(seo, { fromPath: "/ar/b", toPath: "/ar/a" });
    await expect(s.add.execute(seo, { fromPath: "/ar/a", toPath: "/ar/b" })).rejects.toBeInstanceOf(RedirectLoopError);
  });

  it("collapses chains both ways: a→b with b→c stores a→c, and x→a moves to c", async () => {
    const s = setup();
    await s.add.execute(seo, { fromPath: "/ar/b", toPath: "/ar/c" });
    await s.add.execute(seo, { fromPath: "/ar/x", toPath: "/ar/a" });
    await s.add.execute(seo, { fromPath: "/ar/a", toPath: "/ar/b" });
    expect(pairs(s.repo)).toEqual(["/ar/a -> /ar/c", "/ar/b -> /ar/c", "/ar/x -> /ar/c"]);
  });

  it("refuses an old link that still opens a page", async () => {
    const s = setup(["/ar/about"]);
    await expect(s.add.execute(seo, { fromPath: "/ar/about", toPath: "/ar" })).rejects.toBeInstanceOf(RedirectShadowsLivePageError);
  });

  it("needs siteSeo", async () => {
    const s = setup();
    await expect(s.add.execute(actor(["siteSocial"]), { fromPath: "/ar/a", toPath: "/ar/b" })).rejects.toBeInstanceOf(PermissionDeniedError);
    await expect(s.list.execute(actor([]), { page: 1, pageSize: 10 })).rejects.toBeInstanceOf(PermissionDeniedError);
  });
});

describe("UpdateRedirect and DeleteRedirect", () => {
  it("changes an automatic row's target and keeps it automatic", async () => {
    const s = setup();
    await s.slug.execute({ kind: "tags", oldSlug: "old", newSlug: "new", actorId: null });
    const row = [...s.repo.rows.values()].find((r) => r.fromPath === "/ar/tags/old")!;
    expect(await s.update.execute(seo, { id: row.id, toPath: "/ar/sections/news" })).toMatchObject({ toPath: "/ar/sections/news", isAutomatic: true });
    expect(s.audit.entries.at(-1)).toMatchObject({ action: "redirect_updated" });
  });

  it("refuses a target that leads back", async () => {
    const s = setup();
    const a = await s.add.execute(seo, { fromPath: "/ar/a", toPath: "/ar/z" });
    await s.add.execute(seo, { fromPath: "/ar/b", toPath: "/ar/a" });
    // b already ends at z (collapsed), so pointing a at b would lead nowhere new: a → z. Pointing a at itself loops.
    await expect(s.update.execute(seo, { id: a.id, toPath: "/ar/a" })).rejects.toBeInstanceOf(RedirectLoopError);
  });

  it("deletes a row; unknown ids answer not found", async () => {
    const s = setup();
    const a = await s.add.execute(seo, { fromPath: "/ar/a", toPath: "/ar/b" });
    await s.remove.execute(seo, { id: a.id });
    expect(s.repo.rows.size).toBe(0);
    await expect(s.remove.execute(seo, { id: a.id })).rejects.toBeInstanceOf(RedirectNotFoundError);
    await expect(s.update.execute(seo, { id: a.id, toPath: "/ar/c" })).rejects.toBeInstanceOf(RedirectNotFoundError);
  });

  it("lists newest first with search and the automatic filter", async () => {
    const s = setup();
    await s.add.execute(seo, { fromPath: "/ar/first", toPath: "/ar/x" });
    await s.slug.execute({ kind: "tags", oldSlug: "old", newSlug: "new", actorId: null });
    const all = await s.list.execute(seo, { page: 1, pageSize: 10 });
    expect(all.meta.total).toBe(3);
    expect((await s.list.execute(seo, { automatic: false, page: 1, pageSize: 10 })).items.map((row) => row.fromPath)).toEqual(["/ar/first"]);
    expect((await s.list.execute(seo, { q: "TAGS/OLD", page: 1, pageSize: 10 })).meta.total).toBe(2);
  });
});
