import { describe, expect, it } from "vitest";
import { addDismissed, agoParts, asPublicBreaking, readDismissed, shouldShow } from "../lib/breaking-banner";

const NOW = Date.parse("2026-12-13T09:00:00Z");
const alert = { id: "b1", headline: "إغلاق الطريق الدائري", href: "/ar/articles/ring-road", publishedAt: "2026-12-13T08:55:00Z", endsAt: "2026-12-13T15:00:00Z" };
const base = { alert, dismissed: [] as string[], pathname: "/ar/sections/local", language: "ar", showOnHome: true, now: NOW };

describe("public breaking banner rules (spec 06 §2.7)", () => {
  it("shows an active banner on other pages", () => {
    expect(shouldShow(base)).toBe(true);
  });

  it("hides when there is none, when dismissed, or when it ended by the reader's clock", () => {
    expect(shouldShow({ ...base, alert: null })).toBe(false);
    expect(shouldShow({ ...base, dismissed: ["b0", "b1"] })).toBe(false);
    expect(shouldShow({ ...base, now: Date.parse(alert.endsAt) })).toBe(false);
  });

  it("hides on the alert's own page, encoded or not, with or without a trailing slash", () => {
    expect(shouldShow({ ...base, pathname: "/ar/articles/ring-road/" })).toBe(false);
    const arabic = { ...alert, href: "/ar/articles/الطريق" };
    expect(shouldShow({ ...base, alert: arabic, pathname: `/ar/articles/${encodeURIComponent("الطريق")}` })).toBe(false);
  });

  it("hides on the home page only when the home breaking block is hidden", () => {
    expect(shouldShow({ ...base, pathname: "/ar" })).toBe(true);
    expect(shouldShow({ ...base, pathname: "/ar", showOnHome: false })).toBe(false);
    expect(shouldShow({ ...base, pathname: "/ar/brief", showOnHome: false })).toBe(true);
  });

  it("keeps the last 20 dismissed ids and survives bad storage", () => {
    let ids: string[] = [];
    for (let i = 0; i < 25; i += 1) ids = addDismissed(ids, `b${i}`);
    expect(ids).toHaveLength(20);
    expect(ids[0]).toBe("b5");
    expect(addDismissed(["b1", "b2"], "b1")).toEqual(["b2", "b1"]);
    expect(readDismissed(JSON.stringify(["b1", 3]))).toEqual(["b1"]);
    expect(readDismissed("{not json")).toEqual([]);
    expect(readDismissed(null)).toEqual([]);
  });

  it("reads the API answer by hand and refuses links off the site", () => {
    expect(asPublicBreaking({ data: alert })).toEqual(alert);
    expect(asPublicBreaking({ data: null })).toBeNull();
    expect(asPublicBreaking({ data: { ...alert, href: "https://evil.example" } })).toBeNull();
    expect(asPublicBreaking({ data: { ...alert, href: "//evil.example" } })).toBeNull();
    expect(asPublicBreaking({ data: { ...alert, id: 1 } })).toBeNull();
    expect(asPublicBreaking("nope")).toBeNull();
  });

  it("says minutes ago, at least one, then hours", () => {
    expect(agoParts(alert.publishedAt, NOW)).toEqual({ unit: "minutes", count: 5 });
    expect(agoParts("2026-12-13T09:00:30Z", NOW)).toEqual({ unit: "minutes", count: 1 });
    expect(agoParts("2026-12-13T06:30:00Z", NOW)).toEqual({ unit: "hours", count: 2 });
  });
});
