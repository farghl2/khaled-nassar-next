import type { RateLimitRule } from "@/server/platform/rate-limit/rate-limiter.port";

/**
 * The public forms and their limits (spec 09 §3.6). Phase 2 adds "question" and "newsletter"; spec 10 added
 * "proofreading". Each name also appears in the ticket, so a ticket for one form can't be used on another.
 */
export const PUBLIC_FORMS = ["contact", "proofreading"] as const;
export type PublicForm = (typeof PUBLIC_FORMS)[number];

export function isPublicForm(value: string): value is PublicForm {
  return (PUBLIC_FORMS as readonly string[]).includes(value);
}

const HOUR = 60 * 60;
const DAY = 24 * HOUR;

/** Tickets: 30 per 10 minutes per hashed IP. */
export const TICKET_RATE_LIMIT: RateLimitRule = { limit: 30, windowSeconds: 10 * 60 };

/** Submissions per hashed IP, every rule must allow it. */
export const SUBMIT_RATE_LIMITS: Record<PublicForm, readonly RateLimitRule[]> = {
  contact: [
    { limit: 5, windowSeconds: HOUR },
    { limit: 20, windowSeconds: DAY },
  ],
  // Spec 10 §3.5: fewer than messages; a publisher sends one request, not a conversation.
  proofreading: [
    { limit: 3, windowSeconds: HOUR },
    { limit: 10, windowSeconds: DAY },
  ],
};

/** Reader uploads (spec 10 §3.5, the proofreading sample): per hashed IP. */
export const UPLOAD_RATE_LIMITS: readonly RateLimitRule[] = [
  { limit: 5, windowSeconds: HOUR },
  { limit: 10, windowSeconds: DAY },
];

/** The search page: 60 searches a minute per hashed IP (spec 09 §3.6); over it, the page says wait. */
export const SEARCH_RATE_LIMIT: RateLimitRule = { limit: 60, windowSeconds: 60 };

/** A ticket is good for 2 hours: long enough to write a message, short enough that an old one is useless. */
export const TICKET_LIFETIME_MS = 2 * 60 * 60 * 1000;
/** No person reads a form and fills it in under 3 seconds. */
export const MIN_FILL_MS = 3_000;
/** The same text from the same place within 10 minutes is a double send. */
export const DUPLICATE_WINDOW_SECONDS = 10 * 60;
