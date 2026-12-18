/** How long proofreading requests and their samples are kept (spec 10 §2.5). */
const DAY_MS = 24 * 60 * 60 * 1000;

export const REQUEST_RETENTION = {
  /** Archived requests: 12 months after archiving (as contact messages). */
  archivedDays: 365,
  /** Requests never archived: 24 months after they arrived. */
  unarchivedDays: 730,
  /** Suspected spam: 30 days after it arrived. */
  spamDays: 30,
  /** The sample file: 90 days after the request was archived. */
  sampleAfterArchiveDays: 90,
} as const;

const daysBefore = (now: Date, days: number) => new Date(now.getTime() - days * DAY_MS);

export type RequestCutoffs = { archivedBefore: Date; receivedBefore: Date; spamBefore: Date };

export function requestCutoffs(now: Date): RequestCutoffs {
  return {
    archivedBefore: daysBefore(now, REQUEST_RETENTION.archivedDays),
    receivedBefore: daysBefore(now, REQUEST_RETENTION.unarchivedDays),
    spamBefore: daysBefore(now, REQUEST_RETENTION.spamDays),
  };
}

/** Archived before this: their samples go. */
export function sampleCutoff(now: Date): Date {
  return daysBefore(now, REQUEST_RETENTION.sampleAfterArchiveDays);
}
