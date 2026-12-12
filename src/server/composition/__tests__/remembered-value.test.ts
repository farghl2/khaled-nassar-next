import { createRememberedValue } from "../remembered-value";

describe("createRememberedValue", () => {
  it("reads once per period", async () => {
    let time = 0;
    let reads = 0;
    const read = createRememberedValue(async () => `v${++reads}`, { ttlMs: 1000, fallback: "x", now: () => time });
    expect(await read()).toBe("v1");
    time = 999;
    expect(await read()).toBe("v1");
    time = 1000;
    expect(await read()).toBe("v2");
  });

  it("answers the fallback when the read fails, and tries again next time", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    let fail = true;
    const read = createRememberedValue(async () => {
      if (fail) throw new Error("down");
      return "en";
    }, { ttlMs: 1000, fallback: "ar", now: () => 0 });
    expect(await read()).toBe("ar");
    fail = false;
    expect(await read()).toBe("en");
    warn.mockRestore();
  });
});
