import type { ActorResolver } from "@/server/platform/permissions/actor-resolver.port";
import type { Actor } from "@/server/platform/permissions/actor";
import { UnauthenticatedError } from "@/server/platform/errors/application-errors";
import { PassThroughTransactionRunner, RecordingAuditLog, RecordingPageRevalidator, SequentialIds } from "@/server/platform/testing/fakes";
import { AddManualRedirect, DeleteRedirect, ListRedirects, UpdateRedirect } from "../../application/manual-redirects.use-cases";
import { InMemoryRedirectRepository } from "../../application/__tests__/fakes/in-memory-redirect-repository";
import { createAddRedirectHandler, createDeleteRedirectHandler, createListRedirectsHandler, createUpdateRedirectHandler } from "../redirects.routes";

const SITE = "http://localhost:3000";
const actor = (permissions: string[]): Actor => ({ id: "u1", name: "T", email: "t@example.com", roleKey: "custom", roleName: { ar: "", en: "" }, isOwner: false, permissions: new Set(permissions) as Actor["permissions"], dashboardLanguage: "ar" });
const ACTORS: Record<string, Actor> = { seo: actor(["siteSeo"]), social: actor(["siteSocial"]) };

function routes() {
  const repo = new InMemoryRedirectRepository();
  const revalidator = new RecordingPageRevalidator();
  const audit = new RecordingAuditLog();
  const tx = new PassThroughTransactionRunner();
  const resolver: ActorResolver = {
    async resolve(request: Request) {
      const name = request.headers.get("x-test-actor") ?? "seo";
      if (name === "nobody") throw new UnauthenticatedError();
      return ACTORS[name]!;
    },
  };
  const r = () => resolver;
  return {
    list: createListRedirectsHandler(() => new ListRedirects(repo), r),
    add: createAddRedirectHandler(() => new AddManualRedirect(repo, { isLive: async (path) => path === "/ar/files" }, revalidator, audit, tx, new SequentialIds()), r),
    update: createUpdateRedirectHandler(() => new UpdateRedirect(repo, revalidator, audit, tx), r),
    remove: createDeleteRedirectHandler(() => new DeleteRedirect(repo, revalidator, audit, tx), r),
  };
}

const send = (method: string, path: string, body: unknown, actorName = "seo") =>
  new Request(`${SITE}${path}`, { method, headers: { "x-test-actor": actorName, Origin: SITE, "Content-Type": "application/json" }, body: JSON.stringify(body) });
const id = (value: string) => ({ params: Promise.resolve({ id: value }) });

describe("redirects routes (spec 08 §5)", () => {
  it("POST adds (201), refuses duplicates (409), loops, live pages and bad paths (422), and needs siteSeo", async () => {
    const r = routes();
    const added = await r.add(send("POST", "/api/redirects", { fromPath: "/ar/old", toPath: "/ar/new" }), undefined);
    expect(added.status).toBe(201);
    expect((await added.json()).data).toMatchObject({ fromPath: "/ar/old", toPath: "/ar/new", isAutomatic: false });
    const code = async (body: unknown, actorName = "seo") => {
      const response = await r.add(send("POST", "/api/redirects", body, actorName), undefined);
      return [response.status, (await response.json()).error?.code];
    };
    expect(await code({ fromPath: "/ar/old", toPath: "/ar/other" })).toEqual([409, "REDIRECT_DUPLICATE"]);
    expect(await code({ fromPath: "/ar/new", toPath: "/ar/old" })).toEqual([422, "REDIRECT_LOOP"]);
    expect(await code({ fromPath: "/ar/files", toPath: "/ar" })).toEqual([422, "REDIRECT_SHADOWS_LIVE_PAGE"]);
    expect(await code({ fromPath: "/fr/x", toPath: "/ar" })).toEqual([422, "REDIRECT_PATH_INVALID"]);
    expect(await code({ fromPath: "" })).toEqual([422, "VALIDATION_FAILED"]);
    expect(await code({ fromPath: "/ar/a", toPath: "/ar/b" }, "social")).toEqual([403, "PERMISSION_DENIED"]);
  });

  it("GET lists with meta; PATCH changes the target; DELETE answers 204 then 404", async () => {
    const r = routes();
    const created = (await (await r.add(send("POST", "/api/redirects", { fromPath: "/ar/old", toPath: "/ar/new" }), undefined)).json()).data;
    const listed = await r.list(new Request(`${SITE}/api/redirects?automatic=false&q=old`, { headers: { "x-test-actor": "seo" } }), undefined);
    const body = await listed.json();
    expect(body.data).toHaveLength(1);
    expect(body.meta).toMatchObject({ page: 1, total: 1 });
    expect((await (await r.update(send("PATCH", `/api/redirects/${created.id}`, { toPath: "https://example.org/x" }), id(created.id))).json()).data.toPath).toBe("https://example.org/x");
    expect((await r.remove(send("DELETE", `/api/redirects/${created.id}`, {}), id(created.id))).status).toBe(204);
    expect((await r.remove(send("DELETE", `/api/redirects/${created.id}`, {}), id(created.id))).status).toBe(404);
    expect((await r.list(new Request(`${SITE}/api/redirects`, { headers: { "x-test-actor": "nobody" } }), undefined)).status).toBe(401);
  });
});
