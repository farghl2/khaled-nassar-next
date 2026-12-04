import type { ActorResolver } from "@/server/platform/permissions/actor-resolver.port";
import { CheckSlug } from "../../application/check-slug.use-case";
import { CreateSection } from "../../application/create-section.use-case";
import { DeleteSection } from "../../application/delete-section.use-case";
import { GetSection } from "../../application/get-section.use-case";
import { ListSections } from "../../application/list-sections.use-case";
import { ReorderSections } from "../../application/reorder-sections.use-case";
import { UpdateSection } from "../../application/update-section.use-case";
import { analyst, owner, taxonomyKit, writer } from "../../application/__tests__/taxonomy-test-kit";
import {
  createCheckSlugHandler,
  createCreateSectionHandler,
  createDeleteSectionHandler,
  createGetSectionHandler,
  createListSectionsHandler,
  createReorderSectionsHandler,
  createUpdateSectionHandler,
} from "../sections.routes";

const SITE = "http://localhost:3000";
const ACTORS = { owner, writer, analyst };

function routes() {
  const k = taxonomyKit();
  let n = 0;
  const ids = { newId: () => `01950000-0000-7000-8000-${String(++n).padStart(12, "0")}` };
  const resolver: ActorResolver = {
    async resolve(request: Request) {
      return ACTORS[(request.headers.get("x-test-actor") ?? "owner") as keyof typeof ACTORS];
    },
  };
  const r = () => resolver;
  return {
    k,
    list: createListSectionsHandler(() => new ListSections(k.sections, k.usage), r),
    create: createCreateSectionHandler(() => new CreateSection(k.sections, k.redirects, k.usage, k.audit, k.tx, k.pages, k.clock, ids), r),
    get: createGetSectionHandler(() => new GetSection(k.sections, k.usage), r),
    update: createUpdateSectionHandler(() => new UpdateSection(k.sections, k.redirects, k.usage, k.audit, k.tx, k.pages, k.clock), r),
    reorder: createReorderSectionsHandler(() => new ReorderSections(k.sections, k.usage, k.audit, k.tx, k.pages, k.clock), r),
    remove: createDeleteSectionHandler(() => new DeleteSection(k.sections, k.usage, k.audit, k.tx, k.pages, k.clock), r),
    check: createCheckSlugHandler(() => new CheckSlug(k.sections, k.tags, k.redirects), r),
  };
}

const write = (method: string, path: string, body: unknown, actor = "owner") =>
  new Request(`${SITE}${path}`, { method, headers: { Origin: SITE, "Content-Type": "application/json", "x-test-actor": actor }, body: JSON.stringify(body) });
const read = (path: string, actor = "owner") => new Request(`${SITE}${path}`, { headers: { "x-test-actor": actor } });
const params = (id: string) => ({ params: Promise.resolve({ id }) });
const economy = { nameAr: "اقتصاد", nameEn: "Economy", slug: "economy" };

describe("sections routes (spec 04 §5)", () => {
  it("POST creates (201), refuses bad input (422), a writer (403) and another site (403)", async () => {
    const r = routes();

    const created = await r.create(write("POST", "/api/sections", economy));
    expect(created.status).toBe(201);
    expect(((await created.json()) as { data: { slug: string; createdAt: string } }).data).toMatchObject({ slug: "economy", createdAt: "2026-12-02T10:00:00.000Z" });

    const invalid = await r.create(write("POST", "/api/sections", { nameAr: "ا", nameEn: "Economy", slug: "economy" }));
    expect(invalid.status).toBe(422);
    expect(((await invalid.json()) as { error: { fieldErrors: Record<string, string[]> } }).error.fieldErrors.nameAr).toBeDefined();

    const badSlug = await r.create(write("POST", "/api/sections", { ...economy, slug: "Bad Slug", nameEn: "Other" }));
    expect(((await badSlug.json()) as { error: { code: string } }).error.code).toBe("INVALID_SLUG");

    expect((await r.create(write("POST", "/api/sections", economy, "writer"))).status).toBe(403);
    const otherSite = new Request(`${SITE}/api/sections`, { method: "POST", headers: { Origin: "https://evil.example" }, body: JSON.stringify(economy) });
    expect((await r.create(otherSite)).status).toBe(403);
  });

  it("GET lists for writers, refuses analysts, and gets one by id", async () => {
    const r = routes();
    const created = ((await (await r.create(write("POST", "/api/sections", economy))).json()) as { data: { id: string } }).data;

    expect((await r.list(read("/api/sections", "writer"))).status).toBe(200);
    expect((await r.list(read("/api/sections", "analyst"))).status).toBe(403);
    expect((await r.get(read(`/api/sections/${created.id}`), params(created.id))).status).toBe(200);
    expect((await r.get(read("/api/sections/x"), params("not-a-uuid"))).status).toBe(422);
    expect((await r.get(read("/api/sections/x"), params("01950000-0000-7000-8000-999999999999"))).status).toBe(404);
  });

  it("PATCH updates, PUT order reorders, DELETE answers 409 with counts when articles exist", async () => {
    const r = routes();
    const a = ((await (await r.create(write("POST", "/api/sections", economy))).json()) as { data: { id: string } }).data;
    const b = ((await (await r.create(write("POST", "/api/sections", { nameAr: "مجتمع", nameEn: "Society", slug: "society" }))).json()) as { data: { id: string } }).data;

    const patched = await r.update(write("PATCH", `/api/sections/${a.id}`, { slug: "money" }), params(a.id));
    expect(((await patched.json()) as { data: { slug: string } }).data.slug).toBe("money");

    const reordered = await r.reorder(write("PUT", "/api/sections/order", { sectionIds: [b.id, a.id] }));
    expect(((await reordered.json()) as { data: { id: string }[] }).data.map((s) => s.id)).toEqual([b.id, a.id]);
    expect((await r.reorder(write("PUT", "/api/sections/order", { sectionIds: [a.id] }))).status).toBe(409);

    r.k.usage.sections.set(a.id, { total: 2, published: { ar: 1, en: 0 } });
    const blocked = await r.remove(write("DELETE", `/api/sections/${a.id}`, {}), params(a.id));
    expect(blocked.status).toBe(409);
    expect(await blocked.json()).toMatchObject({ error: { code: "SECTION_HAS_ARTICLES" }, meta: { total: 2, publishedAr: 1, publishedEn: 0 } });

    expect((await r.remove(write("DELETE", `/api/sections/${b.id}`, {}), params(b.id))).status).toBe(204);
  });

  it("GET /api/slugs/check answers for a writer", async () => {
    const r = routes();
    await r.create(write("POST", "/api/sections", economy));

    const res = await r.check(read("/api/slugs/check?kind=sections&slug=economy", "writer"));
    expect(await res.json()).toEqual({ data: { available: false, reason: "taken" } });
    expect((await r.check(read("/api/slugs/check?kind=pages&slug=economy"))).status).toBe(422);
  });
});
