import { describe, expect, it } from "vitest";
import { HmacKeyedSigner } from "@/server/platform/crypto/keyed-signer";
import { RateLimitedError } from "@/server/platform/errors/application-errors";
import { InMemoryRateLimiter, MovableClock } from "@/server/platform/testing/fakes";
import { FormExpiredError, PublicFormGuard } from "../public-form-guard";

function setup() {
  const clock = new MovableClock(new Date("2026-12-18T10:00:00Z"));
  const limiter = new InMemoryRateLimiter(clock);
  const guard = new PublicFormGuard(limiter, new HmacKeyedSigner(Buffer.alloc(32, 1)), new HmacKeyedSigner(Buffer.alloc(32, 2)), clock);
  return { clock, limiter, guard };
}

const client = { ip: "203.0.113.9" };
const submission = (ticket: string, extra: Partial<{ honeypot: string; text: string }> = {}) => ({
  form: "contact" as const,
  client,
  ticket,
  honeypot: extra.honeypot ?? "",
  duplicateText: [extra.text ?? "Hello there, a real message"],
});

describe("PublicFormGuard (spec 09 §3.6)", () => {
  it("issues a ticket that expires in 2 hours", async () => {
    const { guard } = setup();
    const { ticket, expiresAt } = await guard.issueTicket("contact", client);
    expect(ticket).toMatch(/^[\w-]+\.[\w-]+$/);
    expect(expiresAt).toBe("2026-12-18T12:00:00.000Z");
  });

  it("accepts a real submission after 3 seconds", async () => {
    const { guard, clock } = setup();
    const { ticket } = await guard.issueTicket("contact", client);
    clock.advance(3_000);
    expect(await guard.check(submission(ticket))).toEqual({ kind: "accept" });
  });

  it("drops a submission sent in under 3 seconds", async () => {
    const { guard, clock } = setup();
    const { ticket } = await guard.issueTicket("contact", client);
    clock.advance(2_900);
    expect(await guard.check(submission(ticket))).toEqual({ kind: "silent_drop", reason: "too_fast" });
  });

  it("drops a missing or forged ticket and a filled honeypot", async () => {
    const { guard, clock } = setup();
    const { ticket } = await guard.issueTicket("contact", client);
    clock.advance(10_000);
    expect(await guard.check(submission(""))).toEqual({ kind: "silent_drop", reason: "ticket_invalid" });
    expect(await guard.check(submission(`${ticket}x`))).toEqual({ kind: "silent_drop", reason: "ticket_invalid" });
    expect(await guard.check(submission(ticket, { honeypot: "https://spam.example" }))).toEqual({ kind: "silent_drop", reason: "honeypot" });
  });

  it("refuses an expired ticket with FORM_EXPIRED", async () => {
    const { guard, clock } = setup();
    const { ticket } = await guard.issueTicket("contact", client);
    clock.advance(2 * 60 * 60 * 1000);
    await expect(guard.check(submission(ticket))).rejects.toBeInstanceOf(FormExpiredError);
  });

  it("drops the same text from the same place inside 10 minutes, and accepts it again after", async () => {
    const { guard, clock } = setup();
    const { ticket } = await guard.issueTicket("contact", client);
    clock.advance(5_000);
    expect(await guard.check(submission(ticket))).toEqual({ kind: "accept" });
    expect(await guard.check(submission(ticket, { text: "  HELLO there,   a real message " }))).toEqual({ kind: "silent_drop", reason: "duplicate" });
    expect(await guard.check(submission(ticket, { text: "Another message" }))).toEqual({ kind: "accept" });
    clock.advance(10 * 60 * 1000);
    const fresh = await guard.issueTicket("contact", client);
    clock.advance(5_000);
    expect(await guard.check(submission(fresh.ticket))).toEqual({ kind: "accept" });
  });

  it("allows 5 contact messages an hour per IP and refuses the 6th with a wait", async () => {
    const { guard } = setup();
    for (let i = 0; i < 5; i++) await guard.limit("contact", client);
    const error = await guard.limit("contact", client).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(RateLimitedError);
    expect((error as RateLimitedError).retryAfterSeconds).toBeGreaterThan(0);
    await expect(guard.limit("contact", { ip: "198.51.100.1" })).resolves.toBeUndefined();
  });

  it("allows 30 tickets per 10 minutes per IP", async () => {
    const { guard } = setup();
    for (let i = 0; i < 30; i++) await guard.issueTicket("contact", client);
    await expect(guard.issueTicket("contact", client)).rejects.toBeInstanceOf(RateLimitedError);
  });

  it("never puts the IP itself in a rate-limit key", () => {
    const { guard } = setup();
    expect(guard.clientKey(client)).not.toContain("203.0.113.9");
    expect(guard.clientKey(client)).toBe(guard.clientKey({ ip: "203.0.113.9" }));
    expect(guard.clientKey({ ip: null })).toBe("unknown");
  });
});
