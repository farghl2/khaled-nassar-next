/**
 * How long reader data is kept (spec 09 §2.8, §3.7). The nightly purge deletes what is older than these.
 */
const DAY_MS = 24 * 60 * 60 * 1000;

export const RETENTION = {
  /** Archived contact messages: 12 months after archiving. */
  archivedMessageDays: 365,
  /** Contact messages never archived: 24 months after they arrived. */
  unarchivedMessageDays: 730,
  /** A done "data deletion request": 30 days after "Mark done". */
  doneDeletionRequestDays: 30,
  /** Suspected spam: 30 days after it arrived. */
  spamDays: 30,
  /** Search terms (ERD Area 10): 13 months. */
  searchQueryDays: 396,
} as const;

export function daysBefore(now: Date, days: number): Date {
  return new Date(now.getTime() - days * DAY_MS);
}

/** The cut-off dates the purge uses: anything changed or created before them goes. */
export function contactMessageCutoffs(now: Date) {
  return {
    archivedBefore: daysBefore(now, RETENTION.archivedMessageDays),
    receivedBefore: daysBefore(now, RETENTION.unarchivedMessageDays),
    deletionRequestDoneBefore: daysBefore(now, RETENTION.doneDeletionRequestDays),
    spamBefore: daysBefore(now, RETENTION.spamDays),
  };
}
