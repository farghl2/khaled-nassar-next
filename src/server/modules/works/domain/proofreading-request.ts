import { parseContactMethod, replyLinksFor, type ContactKind, type ReplyLinks } from "@/server/platform/inbox/contact-method";
import { assertInboxMove, type InboxStatus } from "@/server/platform/inbox/inbox-status";
import { PROOFREADING_REQUEST_LIMITS as LIMITS, type WorkKind } from "@/shared/vocabulary/works";
import type { Language } from "./bilingual-text";
import { isCalendarDay, kuwaitDay } from "./kuwait-day";
import { cleanKinds } from "./work";
import { WorksFieldError } from "./works-errors";

export type ProofreadingRequestFields = {
  name: string;
  contact: string;
  bookTitle: string;
  bookLanguage: Language;
  kinds: readonly string[];
  wordCount?: number | null;
  /** yyyy-mm-dd, not before today in Kuwait. */
  deadline?: string | null;
  note?: string | null;
  language: Language;
};

export type ProofreadingRequestProps = {
  id: string;
  name: string;
  contact: string;
  contactKind: ContactKind;
  bookTitle: string;
  bookLanguage: Language;
  wordCount: number | null;
  kinds: WorkKind[];
  deadline: string | null;
  note: string | null;
  sampleMediaId: string | null;
  sampleDeletedAt: Date | null;
  language: Language;
  status: InboxStatus;
  suspectedSpam: boolean;
  repliedAt: Date | null;
  statusChangedAt: Date;
  createdAt: Date;
};

function text(field: string, value: string, min: number, max: number): string {
  const trimmed = value.trim();
  if (trimmed.length < min) throw new WorksFieldError(field, min === 1 ? "required" : "too_short");
  if (trimmed.length > max) throw new WorksFieldError(field, "too_long");
  return trimmed;
}

/**
 * A request to proofread a book (R-WORK-03, spec 10 §3.3). Arrives unread in the inbox's third tab and moves
 * like a contact message (spec 09 §3.5). Every status change moves `statusChangedAt`, the retention clock.
 */
export class ProofreadingRequest {
  private constructor(public props: ProofreadingRequestProps) {}

  static receive(input: { id: string; fields: ProofreadingRequestFields; sampleMediaId: string | null; suspectedSpam: boolean; now: Date }): ProofreadingRequest {
    const { fields, now } = input;
    const method = parseContactMethod(text("contact", fields.contact, LIMITS.contactMin, LIMITS.contact));
    const wordCount = fields.wordCount ?? null;
    if (wordCount !== null && (!Number.isInteger(wordCount) || wordCount < LIMITS.minWords || wordCount > LIMITS.maxWords)) throw new WorksFieldError("wordCount", "invalid");
    const deadline = (fields.deadline ?? "").trim() || null;
    if (deadline !== null && (!isCalendarDay(deadline) || deadline < kuwaitDay(now))) throw new WorksFieldError("deadline", "invalid");
    const note = (fields.note ?? "").trim();
    if (note.length > LIMITS.note) throw new WorksFieldError("note", "too_long");
    return new ProofreadingRequest({
      id: input.id,
      name: text("name", fields.name, 1, LIMITS.name),
      contact: method.value,
      contactKind: method.kind,
      bookTitle: text("bookTitle", fields.bookTitle, 1, LIMITS.bookTitle),
      bookLanguage: fields.bookLanguage,
      wordCount,
      kinds: cleanKinds("kinds", fields.kinds),
      deadline,
      note: note === "" ? null : note,
      sampleMediaId: input.sampleMediaId,
      sampleDeletedAt: null,
      language: fields.language,
      status: "unread",
      suspectedSpam: input.suspectedSpam,
      repliedAt: null,
      statusChangedAt: now,
      createdAt: now,
    });
  }

  static restore(props: ProofreadingRequestProps): ProofreadingRequest {
    return new ProofreadingRequest({ ...props });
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

  /** Retention removed the sample file (spec 10 §2.5); the request stays. */
  sampleDeleted(now: Date): void {
    this.props.sampleMediaId = null;
    this.props.sampleDeletedAt = now;
  }
}
