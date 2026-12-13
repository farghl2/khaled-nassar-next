import { describe, expect, it } from "vitest";
import { HomePin, MAX_PIN_MS, MIN_PIN_MS } from "../home-pin";

const NOW = new Date("2026-12-13T09:00:00Z");
const after = (ms: number) => new Date(NOW.getTime() + ms);
const pin = (pinnedUntil: Date | null) => HomePin.create({ language: "ar", articleId: "a-1", pinnedUntil, pinnedBy: "u-1", now: NOW });

describe("HomePin (spec 06 §2.12, §4.2)", () => {
  it("pins until removed, or for 1 hour to 7 days", () => {
    expect(pin(null).props).toEqual({ language: "ar", articleId: "a-1", pinnedUntil: null, pinnedBy: "u-1", createdAt: NOW });
    expect(pin(after(MIN_PIN_MS)).props.pinnedUntil).toEqual(after(MIN_PIN_MS));
    expect(pin(after(MAX_PIN_MS)).props.pinnedUntil).toEqual(after(MAX_PIN_MS));
  });

  it("refuses an end under 1 hour away, in the past, or over 7 days away", () => {
    const invalid = expect.objectContaining({ code: "LEAD_STORY_DURATION_INVALID", fieldErrors: { pinnedUntil: ["out_of_range"] } });
    expect(() => pin(after(MIN_PIN_MS - 1000))).toThrow(invalid);
    expect(() => pin(after(-1000))).toThrow(invalid);
    expect(() => pin(after(MAX_PIN_MS + 1000))).toThrow(invalid);
  });

  it("is in effect until its end, with no job switching it off", () => {
    const sixHours = pin(after(6 * MIN_PIN_MS));
    expect(sixHours.isInEffectAt(NOW)).toBe(true);
    expect(sixHours.isInEffectAt(after(6 * MIN_PIN_MS - 1))).toBe(true);
    expect(sixHours.isInEffectAt(after(6 * MIN_PIN_MS))).toBe(false);
    expect(pin(null).isInEffectAt(after(365 * 24 * MIN_PIN_MS))).toBe(true);
  });
});
