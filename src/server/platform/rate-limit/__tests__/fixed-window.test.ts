import { fixedWindow } from "../fixed-window";

describe("fixedWindow", () => {
  it("starts windows on whole multiples of their length", () => {
    const { windowStart } = fixedWindow(new Date("2026-11-28T10:00:42.500Z"), 60);
    expect(windowStart.toISOString()).toBe("2026-11-28T10:00:00.000Z");
  });

  it("says how long until the window ends", () => {
    const { retryAfterSeconds } = fixedWindow(new Date("2026-11-28T10:00:42.500Z"), 60);
    expect(retryAfterSeconds).toBe(18);
  });

  it("waits the full window at its very start", () => {
    expect(fixedWindow(new Date("2026-11-28T10:00:00.000Z"), 60).retryAfterSeconds).toBe(60);
  });
});
