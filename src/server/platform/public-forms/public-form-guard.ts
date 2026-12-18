import { createHash, randomBytes } from "node:crypto";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { KeyedSigner } from "@/server/platform/crypto/keyed-signer";
import { InvalidInputError, RateLimitedError } from "@/server/platform/errors/application-errors";
import type { RateLimiter } from "@/server/platform/rate-limit/rate-limiter.port";
import { readTicket, signTicket } from "./form-ticket";
import { DUPLICATE_WINDOW_SECONDS, MIN_FILL_MS, SEARCH_RATE_LIMIT, SUBMIT_RATE_LIMITS, TICKET_LIFETIME_MS, TICKET_RATE_LIMIT, UPLOAD_RATE_LIMITS, type PublicForm } from "./public-forms";
import { duplicateKeyText } from "./spam-signals";

/** The ticket ran out (2 hours): the form fetches a new one and sends again once by itself. */
export class FormExpiredError extends InvalidInputError {
  constructor() {
    super("FORM_EXPIRED", "The form was open too long. Send it again.");
  }
}

/** Where a public request came from: only the IP, which is hashed before any use and never stored. */
export type PublicClient = { ip: string | null };

/** Why a submission was dropped without telling the sender (spec 09 §3.6, "silent"). */
export type SilentDropReason = "ticket_invalid" | "too_fast" | "honeypot" | "duplicate";

export type SubmissionVerdict = { kind: "accept" } | { kind: "silent_drop"; reason: SilentDropReason };

export type SubmissionInput = {
  form: PublicForm;
  client: PublicClient;
  ticket: string | null | undefined;
  /** The hidden `website` field: people never see it, so anything in it came from a script. */
  honeypot: string | null | undefined;
  /** The fields whose repeat within 10 minutes is a double send. */
  duplicateText: readonly string[];
};

/**
 * The shared public form guard (spec 09 §3.5, §3.6): tickets, rate limits by hashed IP, fill time, honeypot
 * and double sends. Spec 10's proofreading form reuses it. Check 1 (Origin) is `handleRoute`'s and check 2
 * (JSON, 16 KB) is `readPublicJson`'s; the route runs `limit` before it validates the body (check 4).
 */
export class PublicFormGuard {
  constructor(
    private readonly rateLimiter: RateLimiter,
    private readonly ticketSigner: KeyedSigner,
    private readonly ipSigner: KeyedSigner,
    private readonly clock: ClockPort,
  ) {}

  /** A hashed key for the client; readers without an IP share one bucket. */
  clientKey(client: PublicClient): string {
    return client.ip ? this.ipSigner.sign(client.ip).slice(0, 32) : "unknown";
  }

  /** GET /api/public/forms/ticket (IssueFormTicket). */
  async issueTicket(form: PublicForm, client: PublicClient): Promise<{ ticket: string; expiresAt: string }> {
    await this.hit(`form-ticket:ip:${this.clientKey(client)}`, [TICKET_RATE_LIMIT]);
    const issuedAt = this.clock.now().getTime();
    const ticket = signTicket(this.ticketSigner, { form, issuedAt, nonce: randomBytes(12).toString("base64url") });
    return { ticket, expiresAt: new Date(issuedAt + TICKET_LIFETIME_MS).toISOString() };
  }

  /** Check 3: the per-form limits by hashed IP. Runs before the body is validated, so bad bodies count too. */
  async limit(form: PublicForm, client: PublicClient): Promise<void> {
    await this.hit(`form:${form}:ip:${this.clientKey(client)}`, SUBMIT_RATE_LIMITS[form]);
  }

  /**
   * A reader's file upload for a form (spec 10 §3.5): its own limits by hashed IP, and a ticket for the form
   * that is valid and not expired. No fill-time check: a reader may choose the file first. A missing or
   * forged ticket answers like an expired one, so the form fetches a new ticket and tries once more.
   */
  async allowUpload(form: PublicForm, client: PublicClient, ticket: string | null | undefined): Promise<void> {
    await this.hit(`upload:${form}:ip:${this.clientKey(client)}`, UPLOAD_RATE_LIMITS);
    if (readTicket(this.ticketSigner, ticket, form, this.clock.now()).kind !== "valid") throw new FormExpiredError();
  }

  /** The search page's limit (not a form, same hashed key): throws RateLimitedError when over it. */
  async limitSearch(client: PublicClient): Promise<void> {
    await this.hit(`search:ip:${this.clientKey(client)}`, [SEARCH_RATE_LIMIT]);
  }

  /** Checks 5, 6, 7 and 9 in order (CheckPublicSubmission). Throws only for an expired ticket. */
  async check(input: SubmissionInput): Promise<SubmissionVerdict> {
    const now = this.clock.now();
    const ticket = readTicket(this.ticketSigner, input.ticket, input.form, now);
    if (ticket.kind === "invalid") return drop("ticket_invalid");
    if (ticket.kind === "expired") throw new FormExpiredError();
    if (now.getTime() - ticket.issuedAt.getTime() < MIN_FILL_MS) return drop("too_fast");
    if ((input.honeypot ?? "").trim() !== "") return drop("honeypot");
    const textHash = createHash("sha256").update(duplicateKeyText(input.duplicateText)).digest("base64url").slice(0, 32);
    const repeat = await this.rateLimiter.hit(`form:${input.form}:dup:${this.clientKey(input.client)}:${textHash}`, { limit: 1, windowSeconds: DUPLICATE_WINDOW_SECONDS });
    if (!repeat.allowed) return drop("duplicate");
    return { kind: "accept" };
  }

  private async hit(key: string, rules: readonly { limit: number; windowSeconds: number }[]): Promise<void> {
    for (const rule of rules) {
      const result = await this.rateLimiter.hit(`${key}:${rule.windowSeconds}`, rule);
      if (!result.allowed) throw new RateLimitedError(result.retryAfterSeconds);
    }
  }
}

const drop = (reason: SilentDropReason): SubmissionVerdict => ({ kind: "silent_drop", reason });
