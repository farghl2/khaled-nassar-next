import { inAnyRange, inRange, parseIp } from "../ip-ranges";

describe("IP ranges (spec 11 §3.5)", () => {
  it("parses IPv4, IPv6, compressed IPv6 and IPv4-mapped IPv6", () => {
    expect(parseIp("192.0.2.1")).toEqual({ version: 4, value: 0xc0000201n });
    expect(parseIp("2001:db8::1")?.version).toBe(6);
    expect(parseIp("::ffff:192.0.2.1")).toEqual({ version: 4, value: 0xc0000201n });
    expect(parseIp("2001:db8:0:0:0:0:0:1")).toEqual(parseIp("2001:db8::1"));
    expect(parseIp("64:ff9b::192.0.2.1")?.version).toBe(6);
  });

  it("refuses what isn't an address", () => {
    for (const bad of ["", "256.0.0.1", "1.2.3", "1.2.3.4.5", "a.b.c.d", "2001:db8::1::2", "2001:db8:1", "12345::1", "::ffff:999.0.0.1", "1:2:3:4:5:6:7:8:9"]) expect(parseIp(bad)).toBeNull();
  });

  it("checks IPv4 ranges at the bit boundary", () => {
    expect(inRange("20.15.240.64", "20.15.240.64/28")).toBe(true);
    expect(inRange("20.15.240.79", "20.15.240.64/28")).toBe(true);
    expect(inRange("20.15.240.80", "20.15.240.64/28")).toBe(false);
    expect(inRange("10.1.2.3", "0.0.0.0/0")).toBe(true);
    expect(inRange("10.1.2.3", "10.1.2.3")).toBe(true);
  });

  it("checks IPv6 ranges and never mixes versions", () => {
    expect(inRange("2a02:cf40:1::5", "2a02:cf40::/32")).toBe(true);
    expect(inRange("2a02:cf41::5", "2a02:cf40::/32")).toBe(false);
    expect(inRange("192.0.2.1", "2001:db8::/32")).toBe(false);
    expect(inRange("::ffff:192.0.2.9", "192.0.2.0/24")).toBe(true);
  });

  it("never matches a malformed range", () => {
    expect(inRange("192.0.2.1", "192.0.2.0/33")).toBe(false);
    expect(inRange("192.0.2.1", "192.0.2.0/x")).toBe(false);
    expect(inRange("192.0.2.1", "nonsense/24")).toBe(false);
    expect(inRange("not-an-ip", "192.0.2.0/24")).toBe(false);
  });

  it("checks a list", () => {
    expect(inAnyRange("192.0.2.1", ["10.0.0.0/8", "192.0.2.0/24"])).toBe(true);
    expect(inAnyRange("192.0.2.1", [])).toBe(false);
  });
});
