import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createPrismaClient } from "@/server/platform/database/prisma-client";
import { UuidV7Generator } from "@/server/platform/ids/uuid-v7-generator";
import { LiveCoverage, LiveUpdate } from "../../domain/live-coverage";
import { PrismaLiveCoverageRepository } from "../prisma-live-coverage-repository";

/** `live_coverage` and `live_update` (spec 06 §6, §9): saves, client-id uniqueness and cursor paging. */
describe("live coverage repository (PostgreSQL)", () => {
  const prisma = createPrismaClient(process.env.DATABASE_URL ?? "");
  const ids = new UuidV7Generator();
  const repo = new PrismaLiveCoverageRepository(prisma);
  const T0 = new Date("2090-02-01T09:00:00.000Z");
  let userId = "";
  let coverage: LiveCoverage;

  const post = (text: string, at: Date, isKey = false) =>
    LiveUpdate.post({ id: ids.newId(), coverage, clientId: ids.newId(), text, imageId: null, isKey, postedBy: userId, now: at });

  beforeAll(async () => {
    const role = await prisma.role.findFirstOrThrow();
    userId = ids.newId();
    await prisma.appUser.create({ data: { id: userId, name: "Live tester", email: `live-${userId}@example.com`, passwordHash: "x", roleId: role.id } });
    coverage = LiveCoverage.start({ id: ids.newId(), slug: `live-test-${userId.slice(-8)}`, language: "ar", title: "تغطية للتجربة", pinnedSummary: "ملخص التغطية للتجربة", articleId: null, createdBy: userId, now: T0 });
    await repo.save(coverage);
  });

  afterAll(async () => {
    await prisma.liveUpdate.deleteMany({ where: { liveCoverageId: coverage.id } });
    await prisma.liveCoverage.deleteMany({ where: { id: coverage.id } });
    await prisma.appUser.deleteMany({ where: { id: userId } });
    await prisma.$disconnect();
  });

  it("saves and reads a coverage by id and slug; edits and ending are kept", async () => {
    expect((await repo.findBySlug(coverage.props.slug))?.props).toMatchObject({ title: "تغطية للتجربة", status: "live", createdBy: userId });
    expect(await repo.slugExists(coverage.props.slug)).toBe(true);
    coverage.edit({ pinnedSummary: "ملخص جديد للتغطية" }, new Date(T0.getTime() + 1000));
    await repo.save(coverage);
    expect((await repo.findById(coverage.id))?.props).toMatchObject({ pinnedSummary: "ملخص جديد للتغطية", summaryUpdatedAt: new Date(T0.getTime() + 1000) });
  });

  it("refuses a second update with the same client id", async () => {
    const first = post("أول تحديث", T0);
    await repo.saveUpdate(first);
    const copy = new LiveUpdate({ ...first.props, id: ids.newId() });
    await expect(repo.saveUpdate(copy)).rejects.toThrow();
    expect((await repo.findUpdateByClientId(first.props.clientId))?.id).toBe(first.id);
    await repo.deleteUpdate(first.id);
    expect(await repo.findUpdate(coverage.id, first.id)).toBeNull();
  });

  it("pages updates newest first with a cursor, breaking ties on equal times by id; counts and key filter", async () => {
    const same = new Date(T0.getTime() + 60_000);
    const updates = [post("1", T0, true), post("2", same), post("3", same), post("4", new Date(T0.getTime() + 120_000), true)];
    for (const update of updates) await repo.saveUpdate(update);

    const first = await repo.listUpdates(coverage.id, { limit: 2 });
    expect(first.items.map((u) => u.props.text)).toEqual(["4", "3"]);
    expect(first.hasOlder).toBe(true);
    const last = first.items.at(-1)!;
    const next = await repo.listUpdates(coverage.id, { limit: 2, before: { postedAt: last.props.postedAt, id: last.id } });
    expect(next.items.map((u) => u.props.text)).toEqual(["2", "1"]);
    expect(next.hasOlder).toBe(false);
    expect((await repo.listUpdates(coverage.id, { limit: 10, keyOnly: true })).items.map((u) => u.props.text)).toEqual(["4", "1"]);

    const { items } = await repo.list({ language: "ar", status: "live", page: 1, pageSize: 200 });
    expect(items.find((item) => item.coverage.id === coverage.id)?.updates).toBe(4);
  });
});
