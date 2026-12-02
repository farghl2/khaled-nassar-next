import { AddSlugRedirect } from "../add-slug-redirect.use-case";
import { FindRedirect } from "../find-redirect.use-case";
import { IsSlugReserved } from "../is-slug-reserved.use-case";
import { InMemoryRedirectRepository } from "./fakes/in-memory-redirect-repository";
import { SequentialIds } from "@/server/platform/testing/fakes";

function setup() {
  const repo = new InMemoryRedirectRepository();
  const add = new AddSlugRedirect(repo, new SequentialIds());
  return { repo, add, find: new FindRedirect(repo), reserved: new IsSlugReserved(repo) };
}

const pairs = (repo: InMemoryRedirectRepository) => [...repo.rows.values()].map((r) => `${r.fromPath} -> ${r.toPath}`).sort();

describe("AddSlugRedirect (spec 04 §2.4, §2.5)", () => {
  it("adds an automatic permanent redirect in both languages", async () => {
    const { repo, add } = setup();

    await add.execute({ kind: "sections", oldSlug: "economy", newSlug: "money", actorId: "u1" });

    expect(pairs(repo)).toEqual(["/ar/sections/economy -> /ar/sections/money", "/en/sections/economy -> /en/sections/money"]);
    expect([...repo.rows.values()].every((r) => r.isAutomatic && r.createdBy === "u1")).toBe(true);
  });

  it("does nothing when the slug didn't change", async () => {
    const { repo, add } = setup();
    await add.execute({ kind: "tags", oldSlug: "kuwait", newSlug: "kuwait", actorId: null });
    expect(repo.rows.size).toBe(0);
  });

  it("collapses chains: a→b then b→c leaves a→c and b→c", async () => {
    const { repo, add } = setup();
    await add.execute({ kind: "tags", oldSlug: "a1", newSlug: "b1", actorId: null });
    await add.execute({ kind: "tags", oldSlug: "b1", newSlug: "c1", actorId: null });

    expect(pairs(repo)).toEqual([
      "/ar/tags/a1 -> /ar/tags/c1",
      "/ar/tags/b1 -> /ar/tags/c1",
      "/en/tags/a1 -> /en/tags/c1",
      "/en/tags/b1 -> /en/tags/c1",
    ]);
  });

  it("taking back an earlier slug removes its redirects instead of making a loop", async () => {
    const { repo, add } = setup();
    await add.execute({ kind: "sections", oldSlug: "economy", newSlug: "money", actorId: null });
    await add.execute({ kind: "sections", oldSlug: "money", newSlug: "economy", actorId: null });

    expect(pairs(repo)).toEqual(["/ar/sections/money -> /ar/sections/economy", "/en/sections/money -> /en/sections/economy"]);
  });

  it("re-points an existing redirect from the old path instead of adding a second one", async () => {
    const { repo, add } = setup();
    await add.execute({ kind: "tags", oldSlug: "old", newSlug: "kept", actorId: null });
    await add.execute({ kind: "tags", oldSlug: "old", newSlug: "other", actorId: null });

    expect(pairs(repo)).toEqual(["/ar/tags/old -> /ar/tags/other", "/en/tags/old -> /en/tags/other"]);
  });
});

describe("FindRedirect", () => {
  it("returns where an old path goes, or null", async () => {
    const { add, find } = setup();
    await add.execute({ kind: "tags", oldSlug: "old", newSlug: "new", actorId: null });

    expect(await find.execute({ path: "/en/tags/old" })).toEqual({ toPath: "/en/tags/new" });
    expect(await find.execute({ path: "/en/tags/new" })).toBeNull();
  });
});

describe("IsSlugReserved (URLs and slugs: a used slug stays reserved)", () => {
  it("is reserved when it redirects somewhere", async () => {
    const { add, reserved } = setup();
    await add.execute({ kind: "sections", oldSlug: "economy", newSlug: "money", actorId: null });

    expect(await reserved.execute({ kind: "sections", slug: "economy" })).toBe(true);
    expect(await reserved.execute({ kind: "tags", slug: "economy" })).toBe(false);
    expect(await reserved.execute({ kind: "sections", slug: "politics" })).toBe(false);
  });

  it("is free for the entity it already redirects to (taking back its own slug)", async () => {
    const { add, reserved } = setup();
    await add.execute({ kind: "sections", oldSlug: "economy", newSlug: "money", actorId: null });

    expect(await reserved.execute({ kind: "sections", slug: "economy", currentSlug: "money" })).toBe(false);
    expect(await reserved.execute({ kind: "sections", slug: "economy", currentSlug: "politics" })).toBe(true);
  });
});
