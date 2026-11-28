import { describe, expect, it } from "vitest";
import { HealthReport } from "../health-report";

describe("HealthReport", () => {
  const checkedAt = new Date("2026-11-28T09:00:00Z");

  it("is ok when every check is up", () => {
    const report = HealthReport.create({ checks: { database: "up" }, version: "1.0.0", checkedAt });

    expect(report.status).toBe("ok");
  });

  it("is degraded when any check is down", () => {
    const report = HealthReport.create({ checks: { database: "down" }, version: "1.0.0", checkedAt });

    expect(report.status).toBe("degraded");
  });

  it("exposes its checks, version and time as plain data", () => {
    const report = HealthReport.create({ checks: { database: "up" }, version: "1.2.3", checkedAt });

    expect(report.toJSON()).toEqual({
      status: "ok",
      checks: { database: "up" },
      version: "1.2.3",
      checkedAt: "2026-11-28T09:00:00.000Z",
    });
  });
});
