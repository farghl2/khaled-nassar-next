import { describe, expect, it } from "vitest";
import { HmacKeyedSigner } from "@/server/platform/crypto/keyed-signer";
import { readTicket, signTicket } from "../form-ticket";

const signer = new HmacKeyedSigner(Buffer.alloc(32, 7));
const other = new HmacKeyedSigner(Buffer.alloc(32, 8));
const issuedAt = Date.parse("2026-12-18T10:00:00Z");
const at = (ms: number) => new Date(issuedAt + ms);
const ticket = signTicket(signer, { form: "contact", issuedAt, nonce: "n1" });

describe("form tickets (spec 09 §3.6 check 5)", () => {
  it("accepts its own ticket for the same form and gives the time it was issued", () => {
    expect(readTicket(signer, ticket, "contact", at(5_000))).toEqual({ kind: "valid", issuedAt: new Date(issuedAt) });
  });

  it("refuses a ticket signed with another key, a changed payload, or garbage", () => {
    expect(readTicket(other, ticket, "contact", at(5_000))).toEqual({ kind: "invalid" });
    const [, signature] = ticket.split(".");
    const forged = `${Buffer.from(JSON.stringify({ form: "contact", issuedAt: issuedAt - 60_000, nonce: "n1" })).toString("base64url")}.${signature}`;
    expect(readTicket(signer, forged, "contact", at(5_000))).toEqual({ kind: "invalid" });
    expect(readTicket(signer, "not-a-ticket", "contact", at(5_000))).toEqual({ kind: "invalid" });
    expect(readTicket(signer, undefined, "contact", at(5_000))).toEqual({ kind: "invalid" });
  });

  it("refuses a ticket for another form", () => {
    expect(readTicket(signer, ticket, "question", at(5_000))).toEqual({ kind: "invalid" });
  });

  it("expires at 2 hours and refuses a ticket from the future", () => {
    expect(readTicket(signer, ticket, "contact", at(2 * 60 * 60 * 1000 - 1)).kind).toBe("valid");
    expect(readTicket(signer, ticket, "contact", at(2 * 60 * 60 * 1000))).toEqual({ kind: "expired" });
    expect(readTicket(signer, ticket, "contact", at(-1_000))).toEqual({ kind: "invalid" });
  });
});
