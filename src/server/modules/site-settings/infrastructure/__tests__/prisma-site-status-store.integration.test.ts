import "dotenv/config";
import { afterAll, describe, expect, it } from "vitest";
import { createPrismaClient } from "@/server/platform/database/prisma-client";
import { UuidV7Generator } from "@/server/platform/ids/uuid-v7-generator";
import { PrismaSiteStatusStore } from "../prisma-site-status-store";

describe("PrismaSiteStatusStore (PostgreSQL)", () => {
  const prisma = createPrismaClient(process.env.DATABASE_URL ?? "");
  const store = new PrismaSiteStatusStore(prisma);
  const key = `test_${new UuidV7Generator().newId().slice(-8)}`;

  afterAll(async () => {
    await prisma.siteStatus.deleteMany({ where: { key: { startsWith: key } } });
    await prisma.$disconnect();
  });

  it("puts and reads a value; null when missing", async () => {
    expect(await store.get(key)).toBeNull();
    await store.put(key, { submittedAt: null, results: [] });
    await store.put(key, { submittedAt: "2026-12-12T10:00:00.000Z", results: [{ target: "indexnow", code: "ok" }] });
    expect(await store.get(key)).toEqual({ submittedAt: "2026-12-12T10:00:00.000Z", results: [{ target: "indexnow", code: "ok" }] });
  });

  it("keeps the first value when two first visits race (IndexNow key)", async () => {
    const [first, second] = await Promise.all([store.putIfMissing(`${key}_k`, "aaa"), store.putIfMissing(`${key}_k`, "bbb")]);
    expect(first).toBe(second);
    expect(await store.putIfMissing(`${key}_k`, "ccc")).toBe(first);
  });
});
