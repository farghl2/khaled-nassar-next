import { describe, expect, it } from "vitest";
import { createGetHealthHandler } from "../get-health.route";
import { CheckHealth } from "../../application/check-health.use-case";
import { FakeDatabaseHealth } from "../../application/__tests__/fakes/fake-database-health";
import { FixedClock } from "@/server/platform/clock/fixed-clock";
import { healthResponseContract } from "@/shared/contracts/health.contract";

function handlerWith(database: "reachable" | "unreachable") {
  const checkHealth = new CheckHealth(new FakeDatabaseHealth(database), new FixedClock(new Date("2026-11-28T09:00:00Z")), "1.0.0");
  return createGetHealthHandler(() => checkHealth);
}

describe("GET /api/health", () => {
  it("returns 200 and a body that matches the contract when healthy", async () => {
    const response = await handlerWith("reachable")();

    expect(response.status).toBe(200);
    const body = healthResponseContract.parse(await response.json());
    expect(body.data.status).toBe("ok");
  });

  it("returns 503 when degraded, so uptime monitors notice", async () => {
    const response = await handlerWith("unreachable")();

    expect(response.status).toBe(503);
    expect(healthResponseContract.parse(await response.json()).data.checks.database).toBe("down");
  });

  it("is never cached", async () => {
    const response = await handlerWith("reachable")();

    expect(response.headers.get("cache-control")).toBe("no-store");
  });
});
