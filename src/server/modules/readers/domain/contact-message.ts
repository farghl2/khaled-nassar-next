import { parseContactMethod, replyLinksFor, type ContactKind, type ReplyLinks } from "./contact-method";
import { assertInboxMove, type InboxStatus } from "./inbox-status";
import { ContactMessageInvalidError } from "./reader-errors";

export const CONTACT_MESSAGE_TYPES = ["general", "tip", "data_deletion"] as const;
export type ContactMessageType = (typeof CONTACT_MESSAGE_TYPES)[number];
export type ReaderLanguage = "ar" | "en";

export const CONTACT_LIMITS = {
  name: { min: 1, max: 100 },
  contact: { min: 3, max: 200 },
  message: { min: 10, max: 5000 },
} as const;

export type ContactMessageProps = {
  id: string;
  type: ContactMessageType;
  name: string;
  contact: string;
  contactKind: ContactKind;
  message: string;
  language: ReaderLanguage;
  status: InboxStatus;
  suspectedSpam: boolean;
  repliedAt: Date | null;
  statusChangedAt: Date;
  createdAt: Date;
};

function checked(field: "name" | "contact" | "message", value: string): string {
  const text = value.trim();
  const { min, max } = CONTACT_LIMITS[field];
  if (text.length < min) throw new ContactMessageInvalidError(field, "too_short");
  if (text.length > max) throw new ContactMessageInvalidError(field, "too_long");
  return text;
}

/**
 * A message from the contact form (R-PAGE-04, spec 09 §3.1). Arrives unread; staff read, reply outside the
 * platform, archive. Every status change moves `statusChangedAt`, the retention clock (§3.7).
 */
export class ContactMessage {
  private constructor(public props: ContactMessageProps) {}

  static receive(input: { id: string; type: ContactMessageType; name: string; contact: string; message: string; language: ReaderLanguage; suspectedSpam: boolean; now: Date }): ContactMessage {
    const method = parseContactMethod(checked("contact", input.contact));
    return new ContactMessage({
      id: input.id,
      type: input.type,
      name: checked("name", input.name),
      contact: method.value,
      contactKind: method.kind,
      message: checked("message", input.message),
      language: input.language,
      status: "unread",
      suspectedSpam: input.suspectedSpam,
      repliedAt: null,
      statusChangedAt: input.now,
      createdAt: input.now,
    });
  }

  static restore(props: ContactMessageProps): ContactMessage {
    return new ContactMessage({ ...props });
  }

  get id(): string {
    return this.props.id;
  }

  get status(): InboxStatus {
    return this.props.status;
  }

  get replyLinks(): ReplyLinks {
    return replyLinksFor({ value: this.props.contact, kind: this.props.contactKind });
  }

  /** Moves to another status; the same status is a no-op. */
  moveTo(status: InboxStatus, now: Date): void {
    if (status === this.props.status) return;
    assertInboxMove(this.props.status, status);
    this.props.status = status;
    this.props.statusChangedAt = now;
  }

  /** Opening an unread message reads it. */
  markRead(now: Date): void {
    if (this.props.status === "unread") this.moveTo("read", now);
  }

  markReplied(now: Date): void {
    this.markRead(now);
    this.props.repliedAt ??= now;
  }

  clearReplied(): void {
    this.props.repliedAt = null;
  }

  /** A "data deletion request" is done once its data is deleted: it is archived and its 30 days start (§3.7). */
  markDone(now: Date): void {
    this.markRead(now);
    if (this.props.status !== "archived") this.moveTo("archived", now);
  }
}
