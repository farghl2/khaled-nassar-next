import type { ActorResolver } from "@/server/platform/permissions/actor-resolver.port";
import { CreateSection } from "../../application/create-section.use-case";
import { CreateTag } from "../../application/create-tag.use-case";
import { DeleteTag } from "../../application/delete-tag.use-case";
import { MergeTags } from "../../application/merge-tags.use-case";
import { MoveArticlesAndDeleteSection } from "../../application/move-articles-and-delete-section.use-case";
import { owner, taxonomyKit, writer } from "../../application/__tests__/taxonomy-test-kit";
import { createMoveAndDeleteSectionHandler } from "../sections.routes";
import { createDeleteTagHandler, createMergeTagsHandler } from "../tags.routes";

const SITE = "http://localhost:3000";

function routes() {
  const k = taxonomyKit();
  let n = 0;
  const ids = { newId: () => `01950000-0000-7000-8000-${String(++n).padStart(12, "0")}` };
  const resolver: ActorResolver = { resolve: async (request) => (request.headers.get("x-test-actor") === "writer" ? writer : owner) };
  const r = () => resolver;
  return {
    k,
    createTag: new CreateTag(k.tags, k.redirects, k.audit, k.tx, k.clock, ids),
    createSection: new CreateSection(k.sections, k.redirects, k.usage, k.audit, k.tx, k.pages, k.clock, ids),
    merge: createMergeTagsHandler(() => new MergeTags(k.tags, k.redirects, k.usage, k.audit, k.tx, k.pages, k.clock), r),
    deleteTag: createDeleteTagHandler(() => new DeleteTag(k.tags, k.usage, k.audit, k.tx, k.pages, k.clock), r),
    move: createMoveAndDeleteSectionHandler(() => new MoveArticlesAndDeleteSection(k.sections, k.redirects, k.usage, k.audit, k.tx, k.pages, k.clock), r),
  };
}

const write = (method: string, path: string, body: unknown, actor = "owner") =>
  new Request(`${SITE}${path}`, { method, headers: { Origin: SITE, "Content-Type": "application/json", "x-test-actor": actor }, body: JSON.stringify(body) });
const params = (id: string) => ({ params: Promise.resolve({ id }) });

describe("merge, delete and move routes (spec 04 §5)", () => {
  it("POST /api/tags/merge merges (200), refuses a writer (403), bad ids (422) and a second merge (409)", async () => {
    const r = routes();
    const kept = await r.createTag.execute(owner, { nameAr: "الكويت", nameEn: "Kuwait", slug: "kuwait" });
    const gone = await r.createTag.execute(owner, { nameAr: "دولة الكويت", nameEn: "State of Kuwait", slug: "state-of-kuwait" });
    r.k.usage.affected = ["a1"];

    expect((await r.merge(write("POST", "/api/tags/merge", { mergeTagId: gone.id, keepTagId: kept.id }, "writer"))).status).toBe(403);
    expect((await r.merge(write("POST", "/api/tags/merge", { mergeTagId: "x", keepTagId: kept.id }))).status).toBe(422);

    const merged = await r.merge(write("POST", "/api/tags/merge", { mergeTagId: gone.id, keepTagId: kept.id }));
    expect(merged.status).toBe(200);
    expect(await merged.json()).toMatchObject({ data: { keptTag: { id: kept.id }, movedArticleCount: 1 } });

    const again = await r.merge(write("POST", "/api/tags/merge", { mergeTagId: gone.id, keepTagId: kept.id }));
    expect(again.status).toBe(409);
    expect(((await again.json()) as { error: { code: string } }).error.code).toBe("TAG_MERGE_NOT_ALLOWED");
  });

  it("DELETE /api/tags/{id} answers with how many articles lost the tag", async () => {
    const r = routes();
    const tag = await r.createTag.execute(owner, { nameAr: "النفط", nameEn: "Oil", slug: "oil" });
    r.k.usage.affected = ["a1", "a2"];

    expect((await r.deleteTag(write("DELETE", `/api/tags/${tag.id}`, {}, "writer"), params(tag.id))).status).toBe(403);
    expect(await (await r.deleteTag(write("DELETE", `/api/tags/${tag.id}`, {}), params(tag.id))).json()).toEqual({ data: { removedFromArticleCount: 2 } });
    expect((await r.deleteTag(write("DELETE", `/api/tags/${tag.id}`, {}), params(tag.id))).status).toBe(404);
  });

  it("POST /api/sections/{id}/move-and-delete moves and deletes, or 422 INVALID_MOVE_TARGET", async () => {
    const r = routes();
    const from = await r.createSection.execute(owner, { nameAr: "اقتصاد", nameEn: "Economy", slug: "economy" });
    const to = await r.createSection.execute(owner, { nameAr: "مجتمع", nameEn: "Society", slug: "society" });

    const same = await r.move(write("POST", `/api/sections/${from.id}/move-and-delete`, { toSectionId: from.id }), params(from.id));
    expect(same.status).toBe(422);
    expect(((await same.json()) as { error: { code: string } }).error.code).toBe("INVALID_MOVE_TARGET");

    r.k.usage.affected = ["a1"];
    const moved = await r.move(write("POST", `/api/sections/${from.id}/move-and-delete`, { toSectionId: to.id }), params(from.id));
    expect(await moved.json()).toEqual({ data: { movedArticleCount: 1 } });
  });
});
