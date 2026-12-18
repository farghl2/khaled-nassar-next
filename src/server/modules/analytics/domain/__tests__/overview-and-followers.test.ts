import { describe, expect, it } from "vitest";
import { InvalidFollowerEntryError } from "../analytics-errors";
import { followerReminderDue, readFollowerEntry } from "../follower-count";
import { changeOf, kpi, summaryLineOf, weeklyAverage } from "../overview";

describe("overview numbers (spec 11 §3.4)", () => {
  it("works out the change, with 'new' after a zero", () => {
    expect(changeOf(120, 100)).toBeCloseTo(0.2);
    expect(changeOf(5, 0)).toBe("new");
    expect(changeOf(0, 0)).toBe(0);
    expect(changeOf(5, null)).toBeNull();
  });

  it("averages weekly returning readers", () => {
    expect(weeklyAverage([100, 200, 301])).toBe(200);
    expect(weeklyAverage([])).toBe(0);
  });

  it("writes the summary line from the biggest change and the group that gained most", () => {
    const gains = [
      { group: "whatsapp" as const, gain: 300 },
      { group: "x" as const, gain: -50 },
    ];
    expect(summaryLineOf({ views: kpi(118, 100), users: kpi(105, 100), groupGains: gains })).toEqual({ kind: "up", metric: "views", change: 0.18, topGroup: "whatsapp" });
    expect(summaryLineOf({ views: kpi(90, 100), users: kpi(70, 100), groupGains: gains })).toMatchObject({ kind: "down", metric: "users", topGroup: "x" });
    expect(summaryLineOf({ views: kpi(101, 100), users: kpi(99, 100), groupGains: gains })).toEqual({ kind: "flat" });
    expect(summaryLineOf({ views: kpi(150, 100), users: kpi(100, 100), groupGains: [] })).toMatchObject({ topGroup: null });
    expect(summaryLineOf({ views: kpi(150, null), users: kpi(100, null), groupGains: [] })).toBeNull();
  });
});

describe("follower entries (A-STATS-12)", () => {
  it("keeps the typed platforms and skips the empty ones", () => {
    expect(readFollowerEntry({ recordedOn: "2026-12-18", counts: { whatsapp_ar: 15000, x: null, instagram: 0 } }, "2026-12-18")).toEqual({
      recordedOn: "2026-12-18",
      counts: [
        ["whatsapp_ar", 15000],
        ["instagram", 0],
      ],
    });
  });

  it.each([
    [{ recordedOn: "2026-12-19", counts: { x: 1 } }, "recordedOn"],
    [{ recordedOn: "2019-12-31", counts: { x: 1 } }, "recordedOn"],
    [{ recordedOn: "2026-13-01", counts: { x: 1 } }, "recordedOn"],
    [{ recordedOn: "2026-12-18", counts: { x: -1 } }, "x"],
    [{ recordedOn: "2026-12-18", counts: { x: 1.5 } }, "x"],
    [{ recordedOn: "2026-12-18", counts: { youtube: 100_000_001 } }, "youtube"],
    [{ recordedOn: "2026-12-18", counts: {} }, "counts"],
  ])("refuses %o (field %s)", (entry, field) => {
    try {
      readFollowerEntry(entry, "2026-12-18");
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(InvalidFollowerEntryError);
      expect((error as InvalidFollowerEntryError).fieldErrors).toHaveProperty(field);
    }
  });

  it("reminds after 7 days without a count", () => {
    expect(followerReminderDue(null, "2026-12-18")).toBe(true);
    expect(followerReminderDue("2026-12-11", "2026-12-18")).toBe(false);
    expect(followerReminderDue("2026-12-10", "2026-12-18")).toBe(true);
  });
});
