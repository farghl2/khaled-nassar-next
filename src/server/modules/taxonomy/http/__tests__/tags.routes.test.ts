import type { ActorResolver } from "@/server/platform/permissions/actor-resolver.port";
import { CreateTag } from "../../application/create-tag.use-case";
import { GetTag } from "../../application/get-tag.use-case";
import { ListTags } from "../../application/list-tags.use-case";
import { SuggestTags } from "../../application/suggest-tags.use-case";
import { UpdateTag } from "../../application/update-tag.use-case";
import { analyst, owner, taxonomyKit, writer } from "../../application/__tests__/taxonomy-test-kit";
import { createCreateTagHandler, createGetTagHandler, createListTagsHandler, createSuggestTagsHandler, createUpdateTagHandler } from "../tags.routes";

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
    list: createListTagsHandler(() => new ListTags(k.tags, k.usage), r),
    suggest: createSuggestTagsHandler(() => new SuggestTags(k.tags, k.usage), r),
    create: createCreateTagHandler(() => new CreateTag(k.tags, k.redirects, k.audit, k.tx, k.clock, ids), r),
    get: createGetTagHandler(() => new GetTag(k.tags, k.usage), r),
    update: createUpdateTagHandler(() => new UpdateTag(k.tags, k.redirects, k.usage, k.audit, k.tx, k.pages, k.clock), r),
  };
}

const write = (method: string, path: string, body: unknown, actor = "owner") =>
  new Request(`${SITE}${path}`, { method, headers: { Origin: SITE, "Content-Type": "application/json", "x-test-actor": actor }, body: JSON.stringify(body) });
const read = (path: string, actor = "owner") => new Request(`${SITE}${path}`, { headers: { "x-test-actor": actor } });
const params = (id: string) => ({ params: Promise.resolve({ id }) });
const housing = { nameAr: "الإسكان", nameEn: "Housing", slug: "housing" };

describe("tags routes (spec 04 §5)", () => {
  it("POST lets a writer create (201, kind defaults to topic), refuses an analyst and bad input", async () => {
    const r = routes();
    const created = await r.create(write("POST", "/api/tags", housing, "writer"));
    expect(created.status).toBe(201);
    expect(((await created.json()) as { data: { kind: string } }).data.kind).toBe("topic");

    expect((await r.create(write("POST", "/api/tags", { ...housing, nameEn: "Homes", slug: "homes" }, "analyst"))).status).toBe(403);
    expect((await r.create(write("POST", "/api/tags", { ...housing, kind: "animal" }))).status).toBe(422);
  });

  it("POST answers 409 TAG_NAME_TAKEN with the existing tag in meta", async () => {
    const r = routes();
    await r.create(write("POST", "/api/tags", housing));

    const duplicate = await r.create(write("POST", "/api/tags", { ...housing, nameEn: "Homes", slug: "homes" }));
    expect(duplicate.status).toBe(409);
    expect(await duplicate.json()).toMatchObject({ error: { code: "TAG_NAME_TAKEN", fieldErrors: { nameAr: ["taken"] } }, meta: { existingTag: { slug: "housing" } } });
  });

  it("GET lists with paging meta, suggests, and gets one", async () => {
    const r = routes();
    const created = ((await (await r.create(write("POST", "/api/tags", housing))).json()) as { data: { id: string } }).data;

    const list = await r.list(read("/api/tags?sort=name&page=1&pageSize=10", "writer"));
    expect(await list.json()).toMatchObject({ data: [{ slug: "housing" }], meta: { page: 1, pageSize: 10, total: 1 } });
    expect((await r.list(read("/api/tags?pageSize=500"))).status).toBe(422);

    const suggestions = await r.suggest(read("/api/tags/suggestions?q=hous", "writer"));
    expect(await suggestions.json()).toEqual({ data: [{ id: created.id, slug: "housing", kind: "topic", nameAr: "الإسكان", nameEn: "Housing", articleCount: 0 }] });
    expect(await (await r.suggest(read(`/api/tags/suggestions?q=hous&excludeIds=${created.id}`))).json()).toEqual({ data: [] });
    expect((await r.suggest(read("/api/tags/suggestions?q="))).status).toBe(422);
    expect((await r.suggest(read("/api/tags/suggestions?q=a&excludeIds=nope"))).status).toBe(422);

    expect((await r.get(read(`/api/tags/${created.id}`), params(created.id))).status).toBe(200);
  });

  it("PATCH needs taxonomy and changes the slug", async () => {
    const r = routes();
    const created = ((await (await r.create(write("POST", "/api/tags", housing))).json()) as { data: { id: string } }).data;

    expect((await r.update(write("PATCH", `/api/tags/${created.id}`, { nameEn: "Homes" }, "writer"), params(created.id))).status).toBe(403);
    const patched = await r.update(write("PATCH", `/api/tags/${created.id}`, { slug: "homes", wikidataId: "Q1" }), params(created.id));
    expect(((await patched.json()) as { data: { slug: string; wikidataId: string } }).data).toMatchObject({ slug: "homes", wikidataId: "Q1" });
    const badWikidata = await r.update(write("PATCH", `/api/tags/${created.id}`, { wikidataId: "42" }), params(created.id));
    expect(((await badWikidata.json()) as { error: { code: string } }).error.code).toBe("INVALID_WIKIDATA_ID");
  });
});
