import { describe, expect, it } from "vitest";
import { pageDate } from "../lib/dates";

describe("pageDate", () => {
  it("writes the Kuwait date with Latin digits in both languages", () => {
    expect(pageDate("2026-12-11T22:30:00Z", "en")).toBe("December 12, 2026");
    expect(pageDate(new Date("2026-12-11T22:30:00Z"), "ar")).toMatch(/12/);
  });
});
