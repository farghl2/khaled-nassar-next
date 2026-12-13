import { describe, expect, it } from "vitest";
import { BriefDate, kuwaitDay, kuwaitTimeOn } from "../brief-date";

describe("BriefDate (spec 06 §3.1)", () => {
  it("is today in Kuwait time: 23:59 is still today, 00:01 is tomorrow", () => {
    expect(BriefDate.today(new Date("2026-12-02T20:59:00Z")).value).toBe("2026-12-02");
    expect(BriefDate.today(new Date("2026-12-02T21:01:00Z")).value).toBe("2026-12-03");
    expect(kuwaitDay(new Date("2026-12-02T21:00:00Z"))).toBe("2026-12-03");
  });

  it("accepts 2026-01-01 up to today + 30 days and refuses anything else", () => {
    const now = new Date("2026-12-02T09:00:00Z");
    expect(BriefDate.parse("2026-01-01", now).value).toBe("2026-01-01");
    expect(BriefDate.parse("2027-01-01", now).value).toBe("2027-01-01");
    for (const bad of ["2025-12-31", "2027-01-02", "2026-02-30", "2026-1-1", "today"]) {
      expect(() => BriefDate.parse(bad, now)).toThrow(expect.objectContaining({ code: "VALIDATION_FAILED", fieldErrors: { briefDate: ["invalid"] } }));
    }
  });

  it("turns a Kuwait day and clock time into an instant, and steps days", () => {
    expect(kuwaitTimeOn("2026-12-02", "07:00").toISOString()).toBe("2026-12-02T04:00:00.000Z");
    expect(BriefDate.of("2026-12-01").addDays(1).value).toBe("2026-12-02");
    expect(BriefDate.of("2026-03-01").addDays(-1).value).toBe("2026-02-28");
  });
});
