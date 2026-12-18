import { describe, expect, it } from "vitest";
import { latinDigits, parseContactMethod, replyLinksFor } from "../contact-method";

describe("ContactMethod (spec 09 §3.1)", () => {
  it("reads an email address and lowercases it", () => {
    expect(parseContactMethod("  Reader@Example.COM ")).toEqual({ value: "reader@example.com", kind: "email" });
    expect(parseContactMethod("a@b.co")).toEqual({ value: "a@b.co", kind: "email" });
  });

  it("gives an 8-digit Kuwait number the +965 prefix", () => {
    expect(parseContactMethod("99887766")).toEqual({ value: "+96599887766", kind: "phone" });
    expect(parseContactMethod("9988 7766")).toEqual({ value: "+96599887766", kind: "phone" });
  });

  it("reads international numbers with spaces, dashes and brackets, and 00 as +", () => {
    expect(parseContactMethod("+44 20 7946 0958")).toEqual({ value: "+442079460958", kind: "phone" });
    expect(parseContactMethod("(+965) 9988-7766")).toEqual({ value: "+96599887766", kind: "phone" });
    expect(parseContactMethod("00965 99887766")).toEqual({ value: "+96599887766", kind: "phone" });
  });

  it("turns Arabic-Indic digits into Latin digits first", () => {
    expect(latinDigits("٩٩٨٨٧٧٦٦ ۱۲")).toBe("99887766 12");
    expect(parseContactMethod("٩٩٨٨٧٧٦٦")).toEqual({ value: "+96599887766", kind: "phone" });
  });

  it("keeps anything else as typed", () => {
    expect(parseContactMethod(" @handle ")).toEqual({ value: "@handle", kind: "other" });
    expect(parseContactMethod("12345")).toEqual({ value: "12345", kind: "other" });
  });

  it("gives the reply links of each kind", () => {
    expect(replyLinksFor({ value: "a@b.co", kind: "email" })).toEqual({ email: "mailto:a@b.co" });
    expect(replyLinksFor({ value: "+96599887766", kind: "phone" })).toEqual({ whatsapp: "https://wa.me/96599887766", call: "tel:+96599887766" });
    expect(replyLinksFor({ value: "@handle", kind: "other" })).toEqual({});
  });
});
