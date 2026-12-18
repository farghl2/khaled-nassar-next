import { ConflictError } from "@/server/platform/errors/application-errors";

/**
 * The shared inbox vocabulary (spec 09 §3.5): contact messages now, proofreading requests in spec 10.
 * unread ⇄ read, either → archived, archived → read (restore).
 */
export const INBOX_STATUSES = ["unread", "read", "archived"] as const;
export type InboxStatus = (typeof INBOX_STATUSES)[number];

export class InvalidInboxTransitionError extends ConflictError {
  constructor(from: InboxStatus, to: InboxStatus) {
    super("INBOX_TRANSITION_NOT_ALLOWED", `Can't move an item from ${from} to ${to}`);
  }
}

const ALLOWED: Record<InboxStatus, readonly InboxStatus[]> = {
  unread: ["read", "archived"],
  read: ["unread", "archived"],
  archived: ["read"],
};

export function canMoveInbox(from: InboxStatus, to: InboxStatus): boolean {
  return ALLOWED[from].includes(to);
}

export function assertInboxMove(from: InboxStatus, to: InboxStatus): void {
  if (!canMoveInbox(from, to)) throw new InvalidInboxTransitionError(from, to);
}
