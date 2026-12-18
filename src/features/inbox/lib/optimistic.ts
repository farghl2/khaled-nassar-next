import type { ContactMessageDto, ContactMessageListItemDto, UpdateContactMessageRequestDto } from "@/shared/contracts/readers.contract";

/**
 * What the server will answer for a status or "replied" change, shown at once (Rule 4, optimistic). Mirrors
 * UpdateContactMessage: "replied" also marks an unread message read; then the status moves.
 */
export function applyMessageChange<T extends ContactMessageDto | ContactMessageListItemDto>(message: T, change: UpdateContactMessageRequestDto, now: Date = new Date()): T {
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
