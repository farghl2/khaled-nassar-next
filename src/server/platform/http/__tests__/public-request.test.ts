import { describe, expect, it } from "vitest";
import { PayloadTooLargeError, UnsupportedMediaTypeError } from "@/server/platform/errors/application-errors";
import { clientIpFromHeaders, hasStaffSessionCookie, readPublicJson } from "../public-request";

const post = (body: string, type = "application/json") => new Request("https://site.test/api/public/x", { method: "POST", headers: { "Content-Type": type }, body });

describe("public request helpers (spec 09 §3.6 check 2)", () => {
  it("reads a JSON body", async () => {
    expect(await readPublicJson(post('{"a":1}'))).toEqual({ a: 1 });
    expect(await readPublicJson(post('{"a":1}', "application/json; charset=utf-8"))).toEqual({ a: 1 });
  });

  it("refuses anything that isn't JSON", async () => {
    await expect(readPublicJson(post("a=1", "application/x-www-form-urlencoded"))).rejects.toBeInstanceOf(UnsupportedMediaTypeError);
    await expect(readPublicJson(post('{"a":1}', "text/plain"))).rejects.toBeInstanceOf(UnsupportedMediaTypeError);
  });

  it("refuses a body over 16 KB", async () => {
    await expect(readPublicJson(post(JSON.stringify({ message: "x".repeat(17 * 1024) })))).rejects.toBeInstanceOf(PayloadTooLargeError);
  });

  it("gives an empty object for broken JSON, so the contract answers 422", async () => {
    expect(await readPublicJson(post("{broken"))).toEqual({});
  });

  it("sees the staff session cookie without reading it", () => {
    expect(hasStaffSessionCookie("a=1; kn_session=abc")).toBe(true);
    expect(hasStaffSessionCookie("kn_sessionx=1")).toBe(false);
    expect(hasStaffSessionCookie(null)).toBe(false);
  });
});

describe("clientIpFromHeaders", () => {
  it("takes the first forwarded address, then x-real-ip, else null", () => {
    expect(clientIpFromHeaders(new Headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" }))).toBe("203.0.113.7");
    expect(clientIpFromHeaders(new Headers({ "x-real-ip": "198.51.100.2" }))).toBe("198.51.100.2");
    expect(clientIpFromHeaders(new Headers())).toBeNull();
  });
});
