import { describe, expect, it } from "vitest";
import { PermissionDeniedError, RateLimitedError } from "@/server/platform/errors/application-errors";
import { InvalidInboxTransitionError } from "../../domain/inbox-status";
import { ContactMessageNotFoundError } from "../../domain/reader-errors";
import {
  BulkUpdateContactMessages,
  ContactMessagesCounter,
  DeleteContactMessage,
  GetContactMessage,
  ListContactMessages,
  UpdateContactMessage,
} from "../contact-messages.use-cases";
import { GetInboxCounts, type InboxCounter } from "../inbox-counts";
import { SendContactMessage, type SendContactMessageInput } from "../send-contact-message.use-case";
import { actorWith, readersKit, seedMessage } from "./readers-test-kit";

const editor = actorWith(["messages"]);
const writer = actorWith(["draft"]);
const client = { ip: "203.0.113.9" };

async function sender() {
  const kit = readersKit();
  const send = new SendContactMessage(kit.guard, kit.messages, kit.alerts, kit.clock, kit.ids);
  const { ticket } = await kit.guard.issueTicket("contact", client);
  kit.clock.advance(5_000);
  const input = (overrides: Partial<SendContactMessageInput> = {}): SendContactMessageInput => ({
    type: "tip",
    name: "سارة",
    contact: "Reader@Example.com",
    message: "عندي معلومة مهمة عن الخبر",
    language: "ar",
    ticket,
    website: "",
    client,
    ...overrides,
  });
  return { ...kit, send, input };
}

describe("SendContactMessage (spec 09 §4, F-R09)", () => {
  it("saves the message unread and alerts staff", async () => {
    const { send, input, messages, alerts } = await sender();
    expect(await send.execute(input())).toEqual({ received: true });
    const [saved] = [...messages.rows.values()];
    expect(saved?.props).toMatchObject({ type: "tip", contact: "reader@example.com", contactKind: "email", status: "unread", suspectedSpam: false, language: "ar" });
    expect(alerts.alerts).toEqual([{ id: saved?.id, type: "tip" }]);
  });

  it("answers the same and saves nothing for a filled honeypot", async () => {
    const { send, input, messages, alerts } = await sender();
    expect(await send.execute(input({ website: "https://spam.example" }))).toEqual({ received: true });
    expect(messages.rows.size).toBe(0);
    expect(alerts.alerts).toEqual([]);
  });

  it("answers the same and saves nothing when sent too fast", async () => {
    const kit = readersKit();
    const send = new SendContactMessage(kit.guard, kit.messages, kit.alerts, kit.clock, kit.ids);
    const { ticket } = await kit.guard.issueTicket("contact", client);
    kit.clock.advance(1_000);
    expect(await send.execute({ type: "general", name: "x", contact: "a@b.co", message: "1234567890", language: "en", ticket, website: "", client })).toEqual({ received: true });
    expect(kit.messages.rows.size).toBe(0);
  });

  it("saves a double send once", async () => {
    const { send, input, messages } = await sender();
    await send.execute(input());
    await send.execute(input());
    expect(messages.rows.size).toBe(1);
  });

  it("saves a link-heavy message as suspected spam, without an alert", async () => {
    const { send, input, messages, alerts } = await sender();
    await send.execute(input({ message: "buy https://a.example https://b.example https://c.example https://d.example" }));
    expect([...messages.rows.values()][0]?.props.suspectedSpam).toBe(true);
    expect(alerts.alerts).toEqual([]);
  });

  it("still answers success when the alert fails", async () => {
    const { send, input, messages, alerts } = await sender();
    alerts.failWith = new Error("mail down");
    expect(await send.execute(input())).toEqual({ received: true });
    expect(messages.rows.size).toBe(1);
  });

  it("refuses the 6th message from one IP in an hour", async () => {
    const { send } = await sender();
    for (let i = 0; i < 5; i++) await send.limit(client);
    await expect(send.limit(client)).rejects.toBeInstanceOf(RateLimitedError);
  });
});

describe("the messages inbox (spec 09 §4, A-INBOX-01)", () => {
  it("lists newest first without spam, with the unread count, and filters", async () => {
    const kit = readersKit();
    const older = await seedMessage(kit.messages, { at: new Date("2026-12-17T09:00:00Z"), type: "general" });
    const newer = await seedMessage(kit.messages, { at: new Date("2026-12-18T09:00:00Z"), type: "tip", name: "Ahmad" });
    await seedMessage(kit.messages, { suspectedSpam: true });
    const list = new ListContactMessages(kit.messages);

    const all = await list.execute(editor, { page: 1, pageSize: 20 });
    expect(all.items.map((item) => item.id)).toEqual([newer.id, older.id]);
    expect(all.meta).toEqual({ page: 1, pageSize: 20, total: 2, unread: 2 });
    expect((await list.execute(editor, { type: "tip", page: 1, pageSize: 20 })).items.map((item) => item.id)).toEqual([newer.id]);
    expect((await list.execute(editor, { q: "ahm", page: 1, pageSize: 20 })).items.map((item) => item.id)).toEqual([newer.id]);
    expect((await list.execute(editor, { spam: true, page: 1, pageSize: 20 })).meta.total).toBe(1);
  });

  it("cuts the preview at 160 characters", async () => {
    const kit = readersKit();
    await seedMessage(kit.messages, { message: "كلمة ".repeat(100) });
    const [item] = (await new ListContactMessages(kit.messages).execute(editor, { page: 1, pageSize: 20 })).items;
    expect(item?.preview.length).toBe(160);
    expect(item?.preview.endsWith("…")).toBe(true);
  });

  it("needs the messages permission for every action", async () => {
    const kit = readersKit();
    const message = await seedMessage(kit.messages);
    await expect(new ListContactMessages(kit.messages).execute(writer, { page: 1, pageSize: 20 })).rejects.toBeInstanceOf(PermissionDeniedError);
    await expect(new GetContactMessage(kit.messages).execute(writer, { id: message.id })).rejects.toBeInstanceOf(PermissionDeniedError);
    await expect(new UpdateContactMessage(kit.messages, kit.audit, kit.tx, kit.clock).execute(writer, { id: message.id, status: "read" })).rejects.toBeInstanceOf(PermissionDeniedError);
    await expect(new DeleteContactMessage(kit.messages, kit.audit, kit.tx).execute(writer, { id: message.id })).rejects.toBeInstanceOf(PermissionDeniedError);
  });

  it("opens a message with its reply links, or answers not found", async () => {
    const kit = readersKit();
    const message = await seedMessage(kit.messages, { contact: "99887766" });
    const view = await new GetContactMessage(kit.messages).execute(editor, { id: message.id });
    expect(view.replyLinks).toEqual({ whatsapp: "https://wa.me/96599887766", call: "tel:+96599887766" });
    await expect(new GetContactMessage(kit.messages).execute(editor, { id: "00000000-0000-7000-8000-000000000999" })).rejects.toBeInstanceOf(ContactMessageNotFoundError);
  });

  it("marks read, replied and archived, logging ids and statuses only", async () => {
    const kit = readersKit();
    const message = await seedMessage(kit.messages, { name: "سارة", contact: "secret@example.com" });
    const update = new UpdateContactMessage(kit.messages, kit.audit, kit.tx, kit.clock);
    expect((await update.execute(editor, { id: message.id, replied: true })).status).toBe("read");
    expect((await update.execute(editor, { id: message.id, status: "archived" })).status).toBe("archived");
    expect(kit.audit.actions()).toEqual(["contact_message_updated", "contact_message_updated"]);
    expect(JSON.stringify(kit.audit.entries)).not.toContain("secret@example.com");
    expect(JSON.stringify(kit.audit.entries)).not.toContain("سارة");
  });

  it("refuses archived → unread", async () => {
    const kit = readersKit();
    const message = await seedMessage(kit.messages);
    const update = new UpdateContactMessage(kit.messages, kit.audit, kit.tx, kit.clock);
    await update.execute(editor, { id: message.id, status: "archived" });
    await expect(update.execute(editor, { id: message.id, status: "unread" })).rejects.toBeInstanceOf(InvalidInboxTransitionError);
  });

  it("bulk-archives what can move and skips the rest", async () => {
    const kit = readersKit();
    const a = await seedMessage(kit.messages);
    const b = await seedMessage(kit.messages);
    const bulk = new BulkUpdateContactMessages(kit.messages, kit.audit, kit.tx, kit.clock);
    expect(await bulk.execute(editor, { ids: [a.id], action: "archive" })).toEqual({ updated: 1, skipped: 0 });
    expect(await bulk.execute(editor, { ids: [a.id, b.id, "00000000-0000-7000-8000-000000000999"], action: "archive" })).toEqual({ updated: 1, skipped: 2 });
    expect(await bulk.execute(editor, { ids: [a.id, b.id], action: "read" })).toEqual({ updated: 0, skipped: 2 });
  });

  it("deletes a message and logs its id and type only", async () => {
    const kit = readersKit();
    const message = await seedMessage(kit.messages, { type: "tip" });
    await new DeleteContactMessage(kit.messages, kit.audit, kit.tx).execute(editor, { id: message.id });
    expect(kit.messages.rows.size).toBe(0);
    expect(kit.audit.entries[0]).toMatchObject({ action: "contact_message_deleted", entityId: message.id, details: { type: "tip" } });
  });
});

describe("GetInboxCounts (spec 09 §3.5)", () => {
  it("counts only the tabs the actor may open, and never spam", async () => {
    const kit = readersKit();
    await seedMessage(kit.messages);
    await seedMessage(kit.messages, { suspectedSpam: true });
    const questions: InboxCounter = { kind: "questions", permission: "questions", countUnread: async () => 7 };
    const counts = new GetInboxCounts([new ContactMessagesCounter(kit.messages), questions]);
    expect(await counts.execute(editor)).toEqual({ messages: 1 });
    expect(await counts.execute(actorWith(["messages", "questions"]))).toEqual({ messages: 1, questions: 7 });
    expect(await counts.execute(writer)).toEqual({});
  });
});
