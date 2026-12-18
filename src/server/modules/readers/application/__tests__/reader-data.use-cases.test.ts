import { describe, expect, it } from "vitest";
import { ForbiddenError, InvalidInputError } from "@/server/platform/errors/application-errors";
import { PurgeExpiredReaderData } from "../purge-expired-reader-data.use-case";
import { ContactMessagesReaderData, DeleteReaderData, FindReaderData, readerDataTerm } from "../reader-data.use-cases";
import { actorWith, owner, readersKit, seedMessage } from "./readers-test-kit";

const editor = actorWith(["messages", "questions", "requests"]);
const DAY = 24 * 60 * 60 * 1000;

describe("reader data terms (spec 09 §3.7)", () => {
  it("reads an email in any case and a phone in any form", () => {
    expect(readerDataTerm("Reader@Example.COM")).toEqual({ contacts: ["reader@example.com"], name: null });
    expect(readerDataTerm("9988 7766")).toEqual({ contacts: ["+96599887766"], name: null });
    expect(readerDataTerm("+965 ٩٩٨٨٧٧٦٦")).toEqual({ contacts: ["+96599887766"], name: null });
    expect(readerDataTerm("سارة")).toEqual({ contacts: ["سارة"], name: "سارة" });
  });

  it("needs 3 to 200 characters", () => {
    expect(() => readerDataTerm("ab")).toThrow(InvalidInputError);
    expect(() => readerDataTerm("x".repeat(201))).toThrow(InvalidInputError);
  });
});

describe("FindReaderData and DeleteReaderData (F-S07)", () => {
  async function seeded() {
    const kit = readersKit();
    const request = await seedMessage(kit.messages, { type: "data_deletion", contact: "Reader@Example.com", message: "احذفوا بياناتي لو سمحتوا" });
    const first = await seedMessage(kit.messages, { contact: "reader@example.com" });
    const second = await seedMessage(kit.messages, { contact: "READER@example.com", type: "tip" });
    const other = await seedMessage(kit.messages, { contact: "someone@example.com", name: "Ahmad" });
    const providers = [new ContactMessagesReaderData(kit.messages)];
    return { ...kit, request, first, second, other, providers };
  }

  it("is for the owner only", async () => {
    const { providers, messages, audit, tx, clock } = await seeded();
    await expect(new FindReaderData(providers).execute(editor, { q: "reader@example.com" })).rejects.toBeInstanceOf(ForbiddenError);
    await expect(new DeleteReaderData(providers, messages, audit, tx, clock).execute(editor, { items: [] })).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("finds a reader's messages by email in any case, leaving out the request itself", async () => {
    const { providers, request, first, second } = await seeded();
    const found = await new FindReaderData(providers).execute(owner, { q: "READER@EXAMPLE.COM", requestId: request.id });
    expect(found.map((match) => match.id).sort()).toEqual([first.id, second.id].sort());
    expect(found[0]?.kind).toBe("contact_message");
  });

  it("finds by phone in any written form and by part of a name", async () => {
    const kit = readersKit();
    const byPhone = await seedMessage(kit.messages, { contact: "+965 9988 7766" });
    const byName = await seedMessage(kit.messages, { name: "Ahmad Ali", contact: "@ahmad" });
    const find = new FindReaderData([new ContactMessagesReaderData(kit.messages)]);
    expect((await find.execute(owner, { q: "99887766" })).map((match) => match.id)).toEqual([byPhone.id]);
    expect((await find.execute(owner, { q: "ahmad" })).map((match) => match.id)).toEqual([byName.id]);
  });

  it("deletes the ticked items, marks the request done, and logs counts without the data", async () => {
    const { providers, messages, audit, tx, clock, request, first, second, other } = await seeded();
    const result = await new DeleteReaderData(providers, messages, audit, tx, clock).execute(owner, {
      items: [
        { kind: "contact_message", id: first.id },
        { kind: "contact_message", id: second.id },
      ],
      requestId: request.id,
    });
    expect(result).toEqual({ deleted: { contact_message: 2 } });
    expect([...messages.rows.keys()].sort()).toEqual([request.id, other.id].sort());
    expect((await messages.findById(request.id))?.props.status).toBe("archived");
    expect(audit.entries).toHaveLength(1);
    expect(audit.entries[0]).toMatchObject({ action: "reader_data_deleted", entityId: request.id, details: { counts: { contact_message: 2 }, requestId: request.id } });
    expect(JSON.stringify(audit.entries)).not.toMatch(/reader@example|سارة/i);
  });

  it("never deletes the request message through the item list", async () => {
    const { providers, messages, audit, tx, clock, request } = await seeded();
    await new DeleteReaderData(providers, messages, audit, tx, clock).execute(owner, { items: [{ kind: "contact_message", id: request.id }], requestId: request.id });
    expect(messages.rows.has(request.id)).toBe(true);
  });

  it("refuses more than 200 items", async () => {
    const { providers, messages, audit, tx, clock } = await seeded();
    const items = Array.from({ length: 201 }, (_, index) => ({ kind: "contact_message" as const, id: `id-${index}` }));
    await expect(new DeleteReaderData(providers, messages, audit, tx, clock).execute(owner, { items })).rejects.toBeInstanceOf(InvalidInputError);
  });
});

describe("PurgeExpiredReaderData (spec 09 §3.7)", () => {
  const now = new Date("2026-12-18T02:00:00Z");
  const ago = (days: number) => new Date(now.getTime() - days * DAY);

  async function purgeWith(setup: (kit: ReturnType<typeof readersKit>) => Promise<string[]>) {
    const kit = readersKit(now);
    const keep = await setup(kit);
    const result = await new PurgeExpiredReaderData(kit.messages, kit.audit, kit.clock).execute();
    return { kit, keep, result };
  }

  it("deletes messages never archived 24 months after arrival", async () => {
    const { kit, result } = await purgeWith(async ({ messages }) => {
      await seedMessage(messages, { id: "keep", at: ago(729) });
      await seedMessage(messages, { id: "gone", at: ago(731) });
      return [];
    });
    expect([...kit.messages.rows.keys()]).toEqual(["keep"]);
    expect(result).toEqual({ contactMessages: 1 });
    expect(kit.audit.entries[0]).toMatchObject({ action: "reader_data_purged", actorId: null, details: { counts: { contact_message: 1 } } });
  });

  it("deletes archived messages 12 months after archiving", async () => {
    const { kit } = await purgeWith(async ({ messages }) => {
      for (const [id, days] of [["keep", 364], ["gone", 366]] as const) {
        const message = await seedMessage(messages, { id, at: ago(700) });
        message.moveTo("archived", ago(days));
        await messages.save(message);
      }
      return [];
    });
    expect([...kit.messages.rows.keys()]).toEqual(["keep"]);
  });

  it("deletes a done deletion request 30 days after it was done", async () => {
    const { kit } = await purgeWith(async ({ messages }) => {
      for (const [id, days] of [["keep", 29], ["gone", 31]] as const) {
        const message = await seedMessage(messages, { id, type: "data_deletion", at: ago(40) });
        message.markDone(ago(days));
        await messages.save(message);
      }
      return [];
    });
    expect([...kit.messages.rows.keys()]).toEqual(["keep"]);
  });

  it("deletes suspected spam after 30 days", async () => {
    const { kit } = await purgeWith(async ({ messages }) => {
      await seedMessage(messages, { id: "keep", suspectedSpam: true, at: ago(29) });
      await seedMessage(messages, { id: "gone", suspectedSpam: true, at: ago(31) });
      return [];
    });
    expect([...kit.messages.rows.keys()]).toEqual(["keep"]);
  });

  it("writes no audit entry when nothing was deleted", async () => {
    const { kit, result } = await purgeWith(async () => []);
    expect(result).toEqual({ contactMessages: 0 });
    expect(kit.audit.entries).toEqual([]);
  });
});
