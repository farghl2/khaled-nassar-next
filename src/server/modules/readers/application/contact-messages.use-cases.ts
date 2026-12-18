import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { ContactMessage, ContactMessageType } from "../domain/contact-message";
import type { ContactMessageRepository } from "../domain/contact-message-repository";
import { canMoveInbox, type InboxStatus } from "../domain/inbox-status";
import { ContactMessageNotFoundError } from "../domain/reader-errors";
import { contactMessageListItem, contactMessageView, type ContactMessageListItem, type ContactMessageView } from "./contact-message-views";
import type { InboxCounter } from "./inbox-counts";

/** Contact messages need the `messages` permission (A-INBOX-01, Audience group). */
const MESSAGES = "messages" as const;

async function load(messages: ContactMessageRepository, id: string): Promise<ContactMessage> {
  const found = await messages.findById(id);
  if (!found) throw new ContactMessageNotFoundError();
  return found;
}

/** The inbox's "Messages" tab count: unread, never suspected spam. */
export class ContactMessagesCounter implements InboxCounter {
  readonly kind = "messages" as const;
  readonly permission = MESSAGES;

  constructor(private readonly messages: ContactMessageRepository) {}

  countUnread(): Promise<number> {
    return this.messages.countUnread();
  }
}

export type ListContactMessagesInput = { status?: InboxStatus; type?: ContactMessageType; spam?: boolean; q?: string; page: number; pageSize: number };

/** GET /api/contact-messages: newest first, with the unread count for the badge. */
export class ListContactMessages {
  constructor(private readonly messages: ContactMessageRepository) {}

  async execute(actor: Actor, input: ListContactMessagesInput): Promise<{ items: ContactMessageListItem[]; meta: { page: number; pageSize: number; total: number; unread: number } }> {
    requirePermission(actor, MESSAGES);
    const q = input.q?.trim();
    const [{ items, total }, unread] = await Promise.all([
      this.messages.list({
        spam: input.spam ?? false,
        page: input.page,
        pageSize: input.pageSize,
        ...(input.status ? { status: input.status } : {}),
        ...(input.type ? { type: input.type } : {}),
        ...(q ? { q } : {}),
      }),
      this.messages.countUnread(),
    ]);
    return { items: items.map(contactMessageListItem), meta: { page: input.page, pageSize: input.pageSize, total, unread } };
  }
}

/** GET /api/contact-messages/{id}: the whole message with its reply links. Opening it doesn't read it: the screen does. */
export class GetContactMessage {
  constructor(private readonly messages: ContactMessageRepository) {}

  async execute(actor: Actor, input: { id: string }): Promise<ContactMessageView> {
    requirePermission(actor, MESSAGES);
    return contactMessageView(await load(this.messages, input.id));
  }
}

/** PATCH /api/contact-messages/{id}: status and "replied". Logged with the id and statuses only (§3.7). */
export class UpdateContactMessage {
  constructor(
    private readonly messages: ContactMessageRepository,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, input: { id: string; status?: InboxStatus; replied?: boolean }): Promise<ContactMessageView> {
    requirePermission(actor, MESSAGES);
    const now = this.clock.now();
    return this.tx.run(async () => {
      const message = await load(this.messages, input.id);
      const from = message.status;
      if (input.replied === true) message.markReplied(now);
      if (input.replied === false) message.clearReplied();
      if (input.status) message.moveTo(input.status, now);
      await this.messages.save(message);
      await this.audit.record({
        actorId: actor.id,
        action: "contact_message_updated",
        entityType: "contact_message",
        entityId: message.id,
        details: { from, to: message.status, ...(input.replied !== undefined ? { replied: input.replied } : {}) },
      });
      return contactMessageView(message);
    });
  }
}

export const MAX_BULK = 100;

/** POST /api/contact-messages/bulk: "Mark read" or "Archive"; items that can't move are skipped. */
export class BulkUpdateContactMessages {
  constructor(
    private readonly messages: ContactMessageRepository,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, input: { ids: readonly string[]; action: "read" | "archive" }): Promise<{ updated: number; skipped: number }> {
    requirePermission(actor, MESSAGES);
    const ids = [...new Set(input.ids)].slice(0, MAX_BULK);
    const target: InboxStatus = input.action === "read" ? "read" : "archived";
    const now = this.clock.now();
    return this.tx.run(async () => {
      const found = await this.messages.findByIds(ids);
      // "Mark read" is for unread items only: it never restores an archived one (that is the item's own Restore).
      const movable = found.filter((message) => (input.action === "read" ? message.status === "unread" : canMoveInbox(message.status, target)));
      for (const message of movable) {
        message.moveTo(target, now);
        await this.messages.save(message);
      }
      if (movable.length > 0) {
        await this.audit.record({ actorId: actor.id, action: "contact_messages_bulk_updated", entityType: "contact_message", details: { to: target, ids: movable.map((message) => message.id) } });
      }
      return { updated: movable.length, skipped: ids.length - movable.length };
    });
  }
}

/** DELETE /api/contact-messages/{id}: logged with the id and type only. */
export class DeleteContactMessage {
  constructor(
    private readonly messages: ContactMessageRepository,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
  ) {}

  async execute(actor: Actor, input: { id: string }): Promise<void> {
    requirePermission(actor, MESSAGES);
    await this.tx.run(async () => {
      const message = await load(this.messages, input.id);
      await this.messages.delete(message.id);
      await this.audit.record({ actorId: actor.id, action: "contact_message_deleted", entityType: "contact_message", entityId: message.id, details: { type: message.props.type } });
    });
  }
}
