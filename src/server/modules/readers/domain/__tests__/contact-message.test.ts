import { describe, expect, it } from "vitest";
import { ContactMessage } from "../contact-message";
import { canMoveInbox, InvalidInboxTransitionError } from "../inbox-status";
import { ContactMessageInvalidError } from "../reader-errors";

const t0 = new Date("2026-12-18T10:00:00Z");
const t1 = new Date("2026-12-18T11:00:00Z");
const receive = (overrides: Partial<{ name: string; contact: string; message: string }> = {}) =>
  ContactMessage.receive({ id: "m1", type: "general", name: "سارة", contact: "99887766", message: "رسالة تجريبية طويلة كفاية", language: "ar", suspectedSpam: false, now: t0, ...overrides });

describe("ContactMessage (spec 09 §3.1)", () => {
  it("arrives unread, trimmed, with the contact method worked out", () => {
    const message = receive({ name: "  سارة  " });
    expect(message.props).toMatchObject({ status: "unread", name: "سارة", contact: "+96599887766", contactKind: "phone", repliedAt: null, statusChangedAt: t0, createdAt: t0 });
    expect(message.replyLinks).toEqual({ whatsapp: "https://wa.me/96599887766", call: "tel:+96599887766" });
  });

  it("checks field lengths at their edges", () => {
    expect(() => receive({ name: " " })).toThrow(ContactMessageInvalidError);
    expect(() => receive({ name: "x".repeat(100) })).not.toThrow();
    expect(() => receive({ name: "x".repeat(101) })).toThrow(ContactMessageInvalidError);
    expect(() => receive({ contact: "ab" })).toThrow(ContactMessageInvalidError);
    expect(() => receive({ contact: "x".repeat(201) })).toThrow(ContactMessageInvalidError);
    expect(() => receive({ message: "123456789" })).toThrow(ContactMessageInvalidError);
    expect(() => receive({ message: "1234567890" })).not.toThrow();
    expect(() => receive({ message: "x".repeat(5001) })).toThrow(ContactMessageInvalidError);
  });

  it("allows unread ⇄ read, either → archived, archived → read, and nothing else", () => {
    expect(canMoveInbox("unread", "read")).toBe(true);
    expect(canMoveInbox("read", "unread")).toBe(true);
    expect(canMoveInbox("unread", "archived")).toBe(true);
    expect(canMoveInbox("read", "archived")).toBe(true);
    expect(canMoveInbox("archived", "read")).toBe(true);
    expect(canMoveInbox("archived", "unread")).toBe(false);
  });

  it("refuses archived → unread and moves the status clock on every change", () => {
    const message = receive();
    message.moveTo("archived", t1);
    expect(message.props.statusChangedAt).toEqual(t1);
    expect(() => message.moveTo("unread", t1)).toThrow(InvalidInboxTransitionError);
  });

  it("keeps the clock when the status doesn't change", () => {
    const message = receive();
    message.moveTo("unread", t1);
    expect(message.props.statusChangedAt).toEqual(t0);
  });

  it("marks an unread message read when it is replied to, and can clear the reply", () => {
    const message = receive();
    message.markReplied(t1);
    expect(message.props).toMatchObject({ status: "read", repliedAt: t1 });
    message.clearReplied();
    expect(message.props.repliedAt).toBeNull();
  });

  it("archives a done deletion request", () => {
    const message = receive();
    message.markDone(t1);
    expect(message.props).toMatchObject({ status: "archived", statusChangedAt: t1 });
    message.markDone(new Date("2026-12-19T00:00:00Z"));
    expect(message.props.statusChangedAt).toEqual(t1);
  });
});
