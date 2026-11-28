import { afterAll, describe, expect, it } from "vitest";
import "dotenv/config";
import { createPrismaClient } from "@/server/platform/database/prisma-client";
import { PrismaDatabaseHealth } from "../prisma-database-health";

/** Needs PostgreSQL: `docker compose up -d` locally, a service container in CI. */
describe("PrismaDatabaseHealth (PostgreSQL)", () => {
  const reachable = createPrismaClient(process.env.DATABASE_URL ?? "");
  const unreachable = createPrismaClient("postgresql://nobody:wrong@127.0.0.1:1/none");

  afterAll(async () => {
    await reachable.$disconnect();
    await unreachable.$disconnect();
  });

  it("answers true when the database accepts queries", async () => {
    expect(await new PrismaDatabaseHealth(reachable).isReachable()).toBe(true);
  });

  it("answers false when the database can't be reached", async () => {
    expect(await new PrismaDatabaseHealth(unreachable, 1_000).isReachable()).toBe(false);
  });
});
