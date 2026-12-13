import { describe, expect, it } from "vitest";
import { pinnedUntilFor, pinStateOf, timeLeft } from "../lib/lead-story";

const NOW = Date.parse("2026-12-13T09:00:00.000Z");
const article = { articleId: "a1", slug: "news", title: "خبر", publishedAt: "2026-12-12T09:00:00.000Z" };
const pin = (pinnedUntil: string | null, withArticle = true, inEffect = true) => ({ language: "ar" as const, articleId: "a1", pinnedUntil, inEffect, article: withArticle ? article : null });

describe("lead story page rules (spec 06 §8.2)", () => {
  it("turns a duration chip into the end to send", () => {
    expect(pinnedUntilFor("6h", new Date(NOW))).toBe("2026-12-13T15:00:00.000Z");
    expect(pinnedUntilFor("3d", new Date(NOW))).toBe("2026-12-16T09:00:00.000Z");
    expect(pinnedUntilFor("untilRemoved", new Date(NOW))).toBeNull();
  });

  it("reads a pin as none, active, ended or unpublished", () => {
    expect(pinStateOf(null, NOW)).toBe("none");
    expect(pinStateOf(pin("2026-12-13T10:00:00.000Z"), NOW)).toBe("active");
    expect(pinStateOf(pin(null), NOW)).toBe("active");
    expect(pinStateOf(pin("2026-12-13T09:00:00.000Z"), NOW)).toBe("ended");
    expect(pinStateOf(pin(null, false, false), NOW)).toBe("unpublished");
    // Before the page knows the time, the server's answer decides.
    expect(pinStateOf(pin("2026-12-13T08:00:00.000Z", true, false), null)).toBe("ended");
  });

  it("says the time left in days or hours (nearest) or minutes (rounded up)", () => {
    expect(timeLeft("2026-12-16T09:00:00.000Z", NOW - 5000)).toEqual({ unit: "days", count: 3 });
    expect(timeLeft("2026-12-13T15:00:00.000Z", NOW + 5000)).toEqual({ unit: "hours", count: 6 });
    // A clock up to a minute old still says 6 for a pin just set for 6 hours.
    expect(timeLeft("2026-12-13T15:00:00.000Z", NOW - 59_000)).toEqual({ unit: "hours", count: 6 });
    expect(timeLeft("2026-12-13T09:20:00.000Z", NOW)).toEqual({ unit: "minutes", count: 20 });
    expect(timeLeft("2026-12-13T08:00:00.000Z", NOW)).toEqual({ unit: "minutes", count: 1 });
  });
});
