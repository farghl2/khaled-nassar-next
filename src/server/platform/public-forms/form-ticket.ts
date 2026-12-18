import type { KeyedSigner } from "@/server/platform/crypto/keyed-signer";
import { TICKET_LIFETIME_MS } from "./public-forms";

/**
 * A form ticket (spec 09 §3.6 check 5): `{ form, issuedAt, nonce }` signed with the `public-form-ticket` key,
 * written as `<payload>.<signature>` in base64url. Public pages are cached, so the form fetches its own
 * ticket when the reader first uses it; the ticket also carries the start time for the fill-time check.
 */
export type TicketPayload = { form: string; issuedAt: number; nonce: string };

export type TicketCheck = { kind: "valid"; issuedAt: Date } | { kind: "invalid" } | { kind: "expired" };

const MAX_TICKET_LENGTH = 512;

export function signTicket(signer: KeyedSigner, payload: TicketPayload): string {
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  return `${body}.${signer.sign(body)}`;
}

/** Checks the signature first, then the form, then the age; a ticket from the future is invalid. */
export function readTicket(signer: KeyedSigner, ticket: string | null | undefined, form: string, now: Date): TicketCheck {
  if (!ticket || ticket.length > MAX_TICKET_LENGTH) return { kind: "invalid" };
  const [body, signature, extra] = ticket.split(".");
  if (!body || !signature || extra !== undefined || !signer.verify(body, signature)) return { kind: "invalid" };
  let payload: Partial<TicketPayload>;
  try {
    payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as Partial<TicketPayload>;
  } catch {
    return { kind: "invalid" };
  }
  if (payload.form !== form || typeof payload.issuedAt !== "number" || !Number.isFinite(payload.issuedAt)) return { kind: "invalid" };
  const age = now.getTime() - payload.issuedAt;
  if (age < 0) return { kind: "invalid" };
  if (age >= TICKET_LIFETIME_MS) return { kind: "expired" };
  return { kind: "valid", issuedAt: new Date(payload.issuedAt) };
}
