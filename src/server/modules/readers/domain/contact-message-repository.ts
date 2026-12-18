import type { ContactMessage, ContactMessageType } from "./contact-message";
import type { InboxStatus } from "./inbox-status";

export type ContactMessageFilter = {
  status?: InboxStatus;
  type?: ContactMessageType;
  /** true: only suspected spam; false (default): never spam. */
  spam: boolean;
  /** Matches name, contact and message, any case. */
  q?: string;
  page: number;
  pageSize: number;
};

/** A match for "Find and delete reader data" (spec 09 §3.7). */
export type ContactMessageMatch = { id: string; type: ContactMessageType; name: string; contact: string; createdAt: Date };

export interface ContactMessageRepository {
  save(message: ContactMessage): Promise<void>;
  findById(id: string): Promise<ContactMessage | null>;
  findByIds(ids: readonly string[]): Promise<ContactMessage[]>;
  list(filter: ContactMessageFilter): Promise<{ items: ContactMessage[]; total: number }>;
  /** Unread messages that aren't suspected spam: the inbox badge. */
  countUnread(): Promise<number>;
  delete(id: string): Promise<void>;
  deleteMany(ids: readonly string[]): Promise<number>;
  /** Messages whose contact equals one of `contacts`, or whose name contains `name` (any case). */
  findReaderData(input: { contacts: readonly string[]; name: string | null; limit: number }): Promise<ContactMessageMatch[]>;
  /** The retention rules of §3.7, at most `limit` rows per call; returns how many were deleted. */
  deleteExpired(cutoffs: { archivedBefore: Date; receivedBefore: Date; deletionRequestDoneBefore: Date; spamBefore: Date }, limit: number): Promise<number>;
}
