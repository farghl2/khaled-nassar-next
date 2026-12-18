import type { InboxStatusDto, UpdateContactMessageRequestDto } from "@/shared/contracts/readers.contract";

/** Anything in the inbox: contact messages and proofreading requests move the same way (spec 09 §3.5). */
type InboxItem = { status: InboxStatusDto; statusChangedAt: string; repliedAt: string | null };

/**
 * What the server will answer for a status or "replied" change, shown at once (Rule 4, optimistic). Mirrors
 * UpdateContactMessage: "replied" also marks an unread message read; then the status moves.
 */
export function applyMessageChange<T extends InboxItem>(message: T, change: UpdateContactMessageRequestDto, now: Date = new Date()): T {
  const at = now.toISOString();
  let status = message.status;
  let statusChangedAt = message.statusChangedAt;
  let repliedAt = message.repliedAt;
  const move = (to: typeof status) => {
    if (to === status) return;
    status = to;
    statusChangedAt = at;
  };
  if (change.replied === true) {
    if (status === "unread") move("read");
    repliedAt ??= at;
  }
  if (change.replied === false) repliedAt = null;
  if (change.status) move(change.status);
  return { ...message, status, statusChangedAt, repliedAt };
}
