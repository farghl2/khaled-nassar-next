import { describe, expect, it } from "vitest";
import { isOnAt, timeLeft } from "../lib/breaking-time";

const NOW = Date.parse("2026-12-13T09:00:00Z");

describe("breaking time wording", () => {
  it("counts hours from one hour, minutes below, at least one minute", () => {
    expect(timeLeft("2026-12-13T15:00:00Z", NOW)).toEqual({ unit: "hours", count: 6 });
    expect(timeLeft("2026-12-13T10:00:00Z", NOW)).toEqual({ unit: "hours", count: 1 });
    expect(timeLeft("2026-12-13T09:59:01Z", NOW)).toEqual({ unit: "minutes", count: 60 });
    expect(timeLeft("2026-12-13T09:00:10Z", NOW)).toEqual({ unit: "minutes", count: 1 });
    expect(timeLeft("2026-12-13T08:00:00Z", NOW)).toEqual({ unit: "minutes", count: 1 });
  });

  it("is on while active and before its end by the screen's clock", () => {
    expect(isOnAt({ isActive: true, endsAt: "2026-12-13T10:00:00Z" }, NOW)).toBe(true);
    expect(isOnAt({ isActive: true, endsAt: "2026-12-13T09:00:00Z" }, NOW)).toBe(false);
    expect(isOnAt({ isActive: false, endsAt: "2026-12-13T10:00:00Z" }, NOW)).toBe(false);
    expect(isOnAt({ isActive: true, endsAt: "2026-12-13T08:00:00Z" }, null)).toBe(true);
  });
});
