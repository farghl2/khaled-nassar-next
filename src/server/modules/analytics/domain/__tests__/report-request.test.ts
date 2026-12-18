import { describe, expect, it } from "vitest";
import { InvalidReportRangeError } from "../analytics-errors";
import { granularityOf, reportCacheKey, resolveReportRequest } from "../report-request";

// 2026-12-18 22:30 UTC is already 19 December in Kuwait.
const lateEvening = new Date("2026-12-18T22:30:00.000Z");
const noon = new Date("2026-12-18T09:00:00.000Z");

describe("resolveReportRequest (spec 11 §3.1)", () => {
  it("reads today in Kuwait time, also after midnight UTC+3", () => {
    expect(resolveReportRequest({ range: "today", compare: "previous", language: "all" }, lateEvening)).toMatchObject({
      period: { from: "2026-12-19", to: "2026-12-19" },
      comparison: { from: "2026-12-18", to: "2026-12-18" },
      granularity: "hour",
      partial: true,
      days: 1,
    });
  });

  it("ends fixed ranges yesterday and compares with the same length before", () => {
    expect(resolveReportRequest({ range: "7d", compare: "previous", language: "ar" }, noon)).toMatchObject({
      period: { from: "2026-12-11", to: "2026-12-17" },
      comparison: { from: "2026-12-04", to: "2026-12-10" },
      granularity: "day",
      partial: false,
      language: "ar",
    });
    expect(resolveReportRequest({ range: "12m", compare: "none", language: "all" }, noon)).toMatchObject({ days: 365, granularity: "week", comparison: null });
  });

  it("compares with the same dates a year earlier", () => {
    expect(resolveReportRequest({ range: "28d", compare: "lastYear", language: "all" }, noon).comparison).toEqual({ from: "2025-11-20", to: "2025-12-17" });
  });

  it("checks a custom range", () => {
    expect(resolveReportRequest({ range: "custom", from: "2026-12-17", to: "2026-12-18", compare: "none", language: "all" }, noon)).toMatchObject({ granularity: "hour", partial: true });
    expect(resolveReportRequest({ range: "custom", from: "2026-12-16", to: "2026-12-18", compare: "none", language: "all" }, noon).granularity).toBe("day");
    const bad = (from: string | undefined, to: string | undefined) => () => resolveReportRequest({ range: "custom", from, to, compare: "none", language: "all" }, noon);
    expect(bad("2026-12-18", "2026-12-17")).toThrow(InvalidReportRangeError);
    expect(bad("2026-12-01", "2026-12-25")).toThrow(InvalidReportRangeError);
    expect(bad("2024-01-01", "2024-02-01")).toThrow(InvalidReportRangeError);
    expect(bad("2026-02-30", "2026-03-01")).toThrow(InvalidReportRangeError);
    expect(bad(undefined, "2026-03-01")).toThrow(InvalidReportRangeError);
  });

  it("picks the granularity at the boundaries", () => {
    expect([granularityOf(2), granularityOf(3), granularityOf(90), granularityOf(91), granularityOf(366), granularityOf(367)]).toEqual(["hour", "day", "day", "week", "week", "month"]);
  });

  it("keys the cache on the parts in any order and on the property", () => {
    expect(reportCacheKey("overview", { a: 1, b: [1, 2] }, "1")).toBe(reportCacheKey("overview", { b: [1, 2], a: 1 }, "1"));
    expect(reportCacheKey("overview", { a: 1 }, "1")).not.toBe(reportCacheKey("overview", { a: 1 }, "2"));
    expect(reportCacheKey("overview", { a: 1 }, "1")).toMatch(/^overview:[0-9a-f]{64}$/);
  });
});
