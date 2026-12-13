import { describe, expect, it } from "vitest";
import { briefCacheProfile, briefCacheSeconds } from "../brief-cache-lifetime";

/** 06:00 on 2 December 2026, Kuwait time. */
const NOW = new Date("2026-12-02T03:00:00Z");

describe("brief cache lifetime (spec 06 §7, ADR 016)", () => {
  it("ends when the next scheduled brief goes out", () => {
    expect(briefCacheSeconds("2026-12-02T04:00:00.000Z", NOW)).toBe(3600);
  });

  it("ends at Kuwait midnight when nothing is scheduled sooner, so 'today' moves on", () => {
    expect(briefCacheSeconds(null, NOW)).toBe(18 * 3600);
    expect(briefCacheSeconds("2026-12-05T04:00:00.000Z", NOW)).toBe(18 * 3600);
  });

  it("is never shorter than 30 seconds", () => {
    expect(briefCacheSeconds("2026-12-02T03:00:05.000Z", NOW)).toBe(30);
    expect(briefCacheSeconds("2026-12-01T00:00:00.000Z", NOW)).toBe(30);
  });

  it("refreshes after the lifetime and keeps the cache in the page for at least 5 minutes", () => {
    expect(briefCacheProfile(60)).toEqual({ stale: 60, revalidate: 60, expire: 300 });
    expect(briefCacheProfile(3600)).toEqual({ stale: 300, revalidate: 3600, expire: 7200 });
  });
});
