import { describe, expect, it } from "vitest";
import { CheckHealth } from "../check-health.use-case";
import { FakeDatabaseHealth } from "./fakes/fake-database-health";
import { FixedClock } from "@/server/platform/clock/fixed-clock";

describe("CheckHealth", () => {
  const clock = new FixedClock(new Date("2026-11-28T09:00:00Z"));

  it("reports ok when the database is reachable", async () => {
    const checkHealth = new CheckHealth(new FakeDatabaseHealth("reachable"), clock, "1.0.0");

    const report = await checkHealth.execute();

    expect(report.toJSON()).toEqual({
      status: "ok",
      checks: { database: "up" },
      version: "1.0.0",
      checkedAt: "2026-11-28T09:00:00.000Z",
    });
  });

  it("reports degraded when the database is not reachable", async () => {
    const checkHealth = new CheckHealth(new FakeDatabaseHealth("unreachable"), clock, "1.0.0");

    expect((await checkHealth.execute()).status).toBe("degraded");
  });

  it("treats an error from the database check as down, not as a crash", async () => {
    const checkHealth = new CheckHealth(new FakeDatabaseHealth("throws"), clock, "1.0.0");

    const report = await checkHealth.execute();

    expect(report.toJSON().checks.database).toBe("down");
  });
});
