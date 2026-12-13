import { describe, expect, it } from "vitest";
import { leadStoryCacheSeconds } from "../lead-story-cache-lifetime";

const NOW = new Date("2026-12-13T09:00:00Z");

describe("lead story cache lifetime (spec 06 §2.12, ADR 016)", () => {
  it("ends when the pin ends", () => {
    expect(leadStoryCacheSeconds("2026-12-13T09:20:00.000Z", NOW)).toBe(20 * 60);
  });

  it("is at most an hour, with or without a pin end", () => {
    expect(leadStoryCacheSeconds(null, NOW)).toBe(3600);
    expect(leadStoryCacheSeconds("2026-12-14T09:00:00.000Z", NOW)).toBe(3600);
  });

  it("is never shorter than 30 seconds, also for an end already past", () => {
    expect(leadStoryCacheSeconds("2026-12-13T09:00:05.000Z", NOW)).toBe(30);
    expect(leadStoryCacheSeconds("2026-12-13T08:00:00.000Z", NOW)).toBe(30);
  });
});
