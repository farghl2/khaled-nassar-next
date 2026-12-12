import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createPrismaClient } from "@/server/platform/database/prisma-client";
import { PrismaTransactionRunner } from "@/server/platform/database/prisma-transaction-runner";
import { UuidV7Generator } from "@/server/platform/ids/uuid-v7-generator";
import { PrismaSettingChangeRepository, PrismaSettingsRepository } from "../prisma-settings-repositories";

describe("site-settings repositories (PostgreSQL)", () => {
  const prisma = createPrismaClient(process.env.DATABASE_URL ?? "");
  const ids = new UuidV7Generator();
  const settings = new PrismaSettingsRepository(prisma);
  const changes = new PrismaSettingChangeRepository(prisma);
  const tx = new PrismaTransactionRunner(prisma);
  const run = ids.newId().slice(-8);
  // Test-only keys: the database doesn't know the registry, so real groups stay untouched.
  const key = `test-${run}`;
  const otherKey = `test-other-${run}`;
  const now = new Date("2026-12-12T10:00:00Z");
  let userId = "";
  const pageIds: string[] = [];

  beforeAll(async () => {
    const role = await prisma.role.findFirstOrThrow();
    userId = ids.newId();
    await prisma.appUser.create({ data: { id: userId, name: "Settings tester", email: `settings-${userId}@example.com`, passwordHash: "x", roleId: role.id } });
  });

  afterAll(async () => {
    await prisma.settingChange.deleteMany({ where: { settingKey: { in: [key, otherKey] } } });
    await prisma.siteSetting.deleteMany({ where: { key: { in: [key, otherKey] } } });
    await prisma.page.deleteMany({ where: { id: { in: pageIds } } });
    await prisma.appUser.deleteMany({ where: { id: userId } });
    await prisma.$disconnect();
  });

  it("inserts the first save at version 1 and then only updates from the version it loaded", async () => {
    expect(await settings.find(key)).toBeNull();
    expect(await settings.save({ key, value: { colour: "#0e6b5c" }, expectedVersion: 0, updatedBy: userId, now })).toBe(true);
    expect(await settings.save({ key, value: { colour: "#000000" }, expectedVersion: 0, updatedBy: userId, now })).toBe(false);
    expect(await settings.save({ key, value: { colour: "#1f4e8c" }, expectedVersion: 1, updatedBy: userId, now })).toBe(true);
    expect(await settings.find(key)).toMatchObject({ value: { colour: "#1f4e8c" }, version: 2, updatedBy: userId });
    expect((await settings.findMany([key, "missing"])).map((row) => row.key)).toEqual([key]);
  });

  it("lets only one of two parallel saves from the same version win", async () => {
    const results = await Promise.all(
      ["#111111", "#222222"].map((colour) => tx.run(() => settings.save({ key, value: { colour }, expectedVersion: 2, updatedBy: userId, now }))),
    );
    expect(results.filter(Boolean)).toHaveLength(1);
    expect((await settings.find(key))?.version).toBe(3);
  });

  it("keeps history newest first, filtered by group, with restoredFromId", async () => {
    await prisma.siteSetting.create({ data: { key: otherKey, value: {}, updatedById: userId } });
    const first = { id: ids.newId(), settingKey: key, changedPaths: ["colour"], before: { colour: "a" }, after: { colour: "b" }, version: 1, restoredFromId: null, changedBy: userId, createdAt: new Date("2026-12-12T10:00:00Z") };
    const second = { ...first, id: ids.newId(), version: 2, restoredFromId: first.id, createdAt: new Date("2026-12-12T11:00:00Z") };
    const other = { ...first, id: ids.newId(), settingKey: otherKey };
    for (const change of [first, second, other]) await changes.append(change);

    const page = await changes.list({ keys: [key], page: 1, pageSize: 10 });
    expect(page.total).toBe(2);
    expect(page.items.map((item) => item.id)).toEqual([second.id, first.id]);
    expect(await changes.find(second.id)).toMatchObject({ restoredFromId: first.id, changedPaths: ["colour"], after: { colour: "b" } });
    expect((await changes.list({ keys: [key], page: 2, pageSize: 1 })).items.map((item) => item.id)).toEqual([first.id]);
  });

  it("allows one live page per built-in kind and keeps slugs reserved after delete", async () => {
    // "advertise" is never seeded (spec 08 §6), so this test owns it.
    const page = (kind: "custom" | "advertise", slug: string, deletedAt: Date | null = null) => {
      const id = ids.newId();
      pageIds.push(id);
      return prisma.page.create({ data: { id, kind, slug, deletedAt } });
    };
    await page("advertise", `advertise-${run}`, new Date());
    if ((await prisma.page.count({ where: { kind: "advertise", deletedAt: null } })) === 0) await page("advertise", `advertise-live-${run}`);
    await expect(page("advertise", `advertise-again-${run}`)).rejects.toThrow();
    await page("custom", `deleted-${run}`, new Date());
    await expect(page("custom", `deleted-${run}`)).rejects.toThrow();
    await expect(page("custom", "Not A Slug")).rejects.toThrow();
  });
});
