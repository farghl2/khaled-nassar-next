import "dotenv/config";
import { afterAll, describe, expect, it } from "vitest";
import { createPrismaClient } from "@/server/platform/database/prisma-client";
import { PrismaTransactionRunner } from "@/server/platform/database/prisma-transaction-runner";
import { UuidV7Generator } from "@/server/platform/ids/uuid-v7-generator";
import { AddSlugRedirect } from "../../application/add-slug-redirect.use-case";
import { FindRedirect } from "../../application/find-redirect.use-case";
import { IsSlugReserved } from "../../application/is-slug-reserved.use-case";
import { PrismaRedirectRepository } from "../prisma-redirect-repository";

describe("PrismaRedirectRepository (PostgreSQL)", () => {
  const prisma = createPrismaClient(process.env.DATABASE_URL ?? "");
  const ids = new UuidV7Generator();
  const repo = new PrismaRedirectRepository(prisma);
  const add = new AddSlugRedirect(repo, ids);
  const run = ids.newId().slice(-8);
  const slug = (word: string) => `${word}-${run}`;

  afterAll(async () => {
    await prisma.redirect.deleteMany({ where: { fromPath: { contains: run } } });
    await prisma.$disconnect();
  });

  it("adds, collapses chains, takes back a slug and finds redirects", async () => {
    await add.execute({ kind: "tags", oldSlug: slug("a"), newSlug: slug("b"), actorId: null });
    await add.execute({ kind: "tags", oldSlug: slug("b"), newSlug: slug("c"), actorId: null });

    const find = new FindRedirect(repo);
    expect(await find.execute({ path: `/en/tags/${slug("a")}` })).toEqual({ toPath: `/en/tags/${slug("c")}` });
    expect(await new IsSlugReserved(repo).execute({ kind: "tags", slug: slug("a") })).toBe(true);

    await add.execute({ kind: "tags", oldSlug: slug("c"), newSlug: slug("a"), actorId: null });
    expect(await find.execute({ path: `/ar/tags/${slug("a")}` })).toBeNull();
    expect(await find.execute({ path: `/ar/tags/${slug("b")}` })).toEqual({ toPath: `/ar/tags/${slug("a")}` });
    expect(await prisma.redirect.count({ where: { fromPath: { contains: run } } })).toBe(4);
  });

  it("joins the caller's transaction, so a failed write leaves no redirect", async () => {
    const tx = new PrismaTransactionRunner(prisma);
    await expect(
      tx.run(async () => {
        await add.execute({ kind: "sections", oldSlug: slug("x"), newSlug: slug("y"), actorId: null });
        throw new Error("the slug change failed");
      }),
    ).rejects.toThrow("the slug change failed");

    expect(await repo.findByFromPath(`/ar/sections/${slug("x")}`)).toBeNull();
  });

  it("refuses a redirect to itself", async () => {
    await expect(repo.upsert({ id: ids.newId(), fromPath: `/ar/tags/${slug("z")}`, toPath: `/ar/tags/${slug("z")}`, isAutomatic: false, createdBy: null })).rejects.toThrow();
  });

  it("lists newest first with search and the automatic filter, and finds and deletes by id", async () => {
    await repo.upsert({ id: ids.newId(), fromPath: `/ar/manual-${run}`, toPath: "/ar", isAutomatic: false, createdBy: null });
    await add.execute({ kind: "sections", oldSlug: slug("s1"), newSlug: slug("s2"), actorId: null });
    const manual = await repo.list({ q: `MANUAL-${run}`, automatic: false, page: 1, pageSize: 10 });
    expect(manual.items.map((row) => row.fromPath)).toEqual([`/ar/manual-${run}`]);
    expect(manual.total).toBe(1);
    const automatic = await repo.list({ q: slug("s1"), automatic: true, page: 1, pageSize: 1 });
    expect(automatic.total).toBe(2);
    expect(automatic.items).toHaveLength(1);
    const row = manual.items[0]!;
    expect(await repo.findById(row.id)).toMatchObject({ fromPath: row.fromPath, isAutomatic: false, createdAt: expect.any(Date) });
    await repo.deleteById(row.id);
    expect(await repo.findById(row.id)).toBeNull();
  });
});
