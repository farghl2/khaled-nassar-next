import { describe, expect, it } from "vitest";
import { BreakingAlert, MAX_BREAKING_MS, type BreakingLength } from "../breaking-alert";

const NOW = new Date("2026-12-13T09:00:00Z");
const HOUR = 60 * 60 * 1000;
const after = (ms: number) => new Date(NOW.getTime() + ms);
const start = (length: BreakingLength = {}, target: { articleId?: string | null; liveCoverageId?: string | null } = { articleId: "a-1" }) =>
  BreakingAlert.start({ id: "b-1", language: "ar", articleId: target.articleId ?? null, liveCoverageId: target.liveCoverageId ?? null, length, createdBy: "u-1", now: NOW });

const durationInvalid = expect.objectContaining({ code: "BREAKING_DURATION_INVALID", fieldErrors: { endsAt: ["out_of_range"] } });
const notActive = expect.objectContaining({ code: "BREAKING_NOT_ACTIVE" });

describe("BreakingAlert (spec 06 §3.2)", () => {
  it("starts now for 6 hours by default", () => {
    expect(start().props).toEqual({ id: "b-1", language: "ar", articleId: "a-1", liveCoverageId: null, startsAt: NOW, endsAt: after(6 * HOUR), createdBy: "u-1" });
  });

  it("takes the duration chips 1, 3, 6, 12 and 24 hours, and refuses any other number", () => {
    for (const hours of [1, 3, 6, 12, 24]) expect(start({ durationHours: hours }).props.endsAt).toEqual(after(hours * HOUR));
    expect(() => start({ durationHours: 2 })).toThrow(durationInvalid);
    expect(() => start({ durationHours: 0 })).toThrow(durationInvalid);
  });

  it("takes an end time up to 72 hours away, and refuses 72 hours and a second, or an end in the past", () => {
    expect(start({ endsAt: after(MAX_BREAKING_MS) }).props.endsAt).toEqual(after(MAX_BREAKING_MS));
    expect(() => start({ endsAt: after(MAX_BREAKING_MS + 1000) })).toThrow(durationInvalid);
    expect(() => start({ endsAt: after(-1000) })).toThrow(durationInvalid);
    expect(() => start({ endsAt: NOW })).toThrow(durationInvalid);
  });

  it("needs an article or a live coverage", () => {
    expect(() => start({}, { articleId: null, liveCoverageId: null })).toThrow(expect.objectContaining({ code: "BREAKING_TARGET_INVALID" }));
    expect(start({}, { liveCoverageId: "c-1" }).props).toMatchObject({ articleId: null, liveCoverageId: "c-1" });
  });

  it("is active from its start and inactive at its end, with nothing switching it off", () => {
    const alert = start({ durationHours: 1 });
    expect(alert.isActiveAt(after(-1))).toBe(false);
    expect(alert.isActiveAt(NOW)).toBe(true);
    expect(alert.isActiveAt(after(HOUR - 1))).toBe(true);
    expect(alert.isActiveAt(after(HOUR))).toBe(false);
  });

  it("hides only while active, ending now", () => {
    const alert = start();
    alert.hide(after(HOUR));
    expect(alert.props.endsAt).toEqual(after(HOUR));
    expect(alert.isActiveAt(after(HOUR))).toBe(false);
    expect(() => alert.hide(after(2 * HOUR))).toThrow(notActive);
  });

  it("is replaced without overlap: the old one ends at the instant the new one starts", () => {
    const old = start();
    const replaceAt = after(2 * HOUR);
    old.endForReplacement(replaceAt);
    const next = BreakingAlert.start({ id: "b-2", language: "ar", articleId: "a-2", liveCoverageId: null, length: {}, createdBy: null, now: replaceAt });
    expect(old.props.endsAt).toEqual(next.props.startsAt);
    expect(old.isActiveAt(replaceAt)).toBe(false);
    expect(next.isActiveAt(replaceAt)).toBe(true);
  });

  it("changes its length while active: a chip counts from now, an end time stays within 72 hours of the start", () => {
    const alert = start();
    alert.changeLength({ durationHours: 3 }, after(5 * HOUR));
    expect(alert.props.endsAt).toEqual(after(8 * HOUR));
    alert.changeLength({ endsAt: after(MAX_BREAKING_MS) }, after(5 * HOUR));
    expect(alert.props.endsAt).toEqual(after(MAX_BREAKING_MS));
    expect(() => alert.changeLength({ endsAt: after(MAX_BREAKING_MS + 1000) }, after(5 * HOUR))).toThrow(durationInvalid);
    expect(() => alert.changeLength({ endsAt: after(4 * HOUR) }, after(5 * HOUR))).toThrow(durationInvalid);
    alert.hide(after(6 * HOUR));
    expect(() => alert.changeLength({ durationHours: 1 }, after(7 * HOUR))).toThrow(notActive);
  });

  it("points to a live coverage and back, but never loses its last target", () => {
    const alert = start();
    alert.pointTo("c-1", NOW);
    expect(alert.props.liveCoverageId).toBe("c-1");
    alert.pointTo(null, NOW);
    expect(alert.props.liveCoverageId).toBeNull();
    const coverageOnly = start({}, { liveCoverageId: "c-1" });
    expect(() => coverageOnly.pointTo(null, NOW)).toThrow(expect.objectContaining({ code: "BREAKING_TARGET_INVALID" }));
  });
});
