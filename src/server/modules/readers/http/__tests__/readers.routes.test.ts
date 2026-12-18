import { UnauthenticatedError } from "@/server/platform/errors/application-errors";
import type { ActorResolver } from "@/server/platform/permissions/actor-resolver.port";
import { BulkUpdateContactMessages, ContactMessagesCounter, DeleteContactMessage, GetContactMessage, ListContactMessages, UpdateContactMessage } from "../../application/contact-messages.use-cases";
import { GetInboxCounts } from "../../application/inbox-counts";
import { ContactMessagesReaderData, DeleteReaderData, FindReaderData } from "../../application/reader-data.use-cases";
import { SendContactMessage } from "../../application/send-contact-message.use-case";
import { actorWith, owner, readersKit, seedMessage } from "../../application/__tests__/readers-test-kit";
import { createFormTicketHandler, createSendContactMessageHandler } from "../public-readers.routes";
import {
  createBulkContactMessagesHandler,
  createDeleteContactMessageHandler,
  createDeleteReaderDataHandler,
  createFindReaderDataHandler,
  createGetContactMessageHandler,
  createInboxCountsHandler,
  createListContactMessagesHandler,
  createUpdateContactMessageHandler,
} from "../staff-readers.routes";

const SITE = "http://localhost:3000";
const ACTORS = { editor: actorWith(["messages"]), writer: actorWith(["draft"]), owner };

function routes() {
  const kit = readersKit();
  const resolver: ActorResolver = {
    async resolve(request: Request) {
      const name = request.headers.get("x-test-actor") ?? "editor";
      if (name === "nobody") throw new UnauthenticatedError();
      return ACTORS[name as keyof typeof ACTORS];
    },
  };
  const r = () => resolver;
  const providers = [new ContactMessagesReaderData(kit.messages)];
  return {
    kit,
    ticket: createFormTicketHandler(() => kit.guard),
    send: createSendContactMessageHandler(() => new SendContactMessage(kit.guard, kit.messages, kit.alerts, kit.clock, kit.ids)),
    counts: createInboxCountsHandler(() => new GetInboxCounts([new ContactMessagesCounter(kit.messages)]), r),
    list: createListContactMessagesHandler(() => new ListContactMessages(kit.messages), r),
    get: createGetContactMessageHandler(() => new GetContactMessage(kit.messages), r),
    update: createUpdateContactMessageHandler(() => new UpdateContactMessage(kit.messages, kit.audit, kit.tx, kit.clock), r),
    remove: createDeleteContactMessageHandler(() => new DeleteContactMessage(kit.messages, kit.audit, kit.tx), r),
    bulk: createBulkContactMessagesHandler(() => new BulkUpdateContactMessages(kit.messages, kit.audit, kit.tx, kit.clock), r),
    find: createFindReaderDataHandler(() => new FindReaderData(providers), r),
    erase: createDeleteReaderDataHandler(() => new DeleteReaderData(providers, kit.messages, kit.audit, kit.tx, kit.clock), r),
  };
}

const publicPost = (body: unknown, headers: Record<string, string> = {}) =>
  new Request(`${SITE}/api/public/contact-messages`, {
    method: "POST",
    headers: { Origin: SITE, "Content-Type": "application/json", "X-Forwarded-For": "203.0.113.9", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
const staff = (method: string, path: string, body?: unknown, actorName = "editor") =>
  new Request(`${SITE}${path}`, { method, headers: { "x-test-actor": actorName, Origin: SITE, "Content-Type": "application/json" }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
const id = (value: string) => ({ params: Promise.resolve({ id: value }) });

async function validBody(r: ReturnType<typeof routes>, overrides: Record<string, unknown> = {}) {
  const issued = await r.ticket(new Request(`${SITE}/api/public/forms/ticket?form=contact`, { headers: { "X-Forwarded-For": "203.0.113.9" } }));
  const { ticket } = (await issued.json()).data;
  r.kit.clock.advance(5_000);
  return { type: "general", name: "سارة", contact: "reader@example.com", message: "رسالة من قارئ طويلة كفاية", language: "ar", ticket, website: "", ...overrides };
}

describe("public contact routes (spec 09 §5, §3.6)", () => {
  it("issues a ticket, never cached; refuses an unknown form", async () => {
    const r = routes();
    const response = await r.ticket(new Request(`${SITE}/api/public/forms/ticket?form=contact`));
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect((await response.json()).data).toMatchObject({ ticket: expect.any(String), expiresAt: expect.any(String) });
    expect((await r.ticket(new Request(`${SITE}/api/public/forms/ticket?form=other`))).status).toBe(422);
  });

  it("answers 202 and saves a real message", async () => {
    const r = routes();
    const response = await r.send(publicPost(await validBody(r)));
    expect(response.status).toBe(202);
    expect(await response.json()).toEqual({ data: { received: true } });
    expect(r.kit.messages.rows.size).toBe(1);
  });

  it("answers a silent drop exactly like a success", async () => {
    const r = routes();
    const saved = await r.send(publicPost(await validBody(r)));
    const dropped = await r.send(publicPost(await validBody(r, { website: "x", message: "رسالة ثانية مختلفة تماما" })));
    expect(dropped.status).toBe(saved.status);
    expect(await dropped.json()).toEqual({ data: { received: true } });
    expect(r.kit.messages.rows.size).toBe(1);
  });

  it("refuses another site's Origin (403), a non-JSON body (415) and a 17 KB body (413)", async () => {
    const r = routes();
    const body = await validBody(r);
    const status = async (request: Request) => (await r.send(request)).status;
    expect(await status(publicPost(body, { Origin: "https://evil.example" }))).toBe(403);
    expect(await status(publicPost("name=x", { "Content-Type": "text/plain" }))).toBe(415);
    expect(await status(publicPost({ ...body, message: "x".repeat(17 * 1024) }))).toBe(413);
    expect(r.kit.messages.rows.size).toBe(0);
  });

  it("answers 422 with field errors for an invalid body, and FORM_EXPIRED for an old ticket", async () => {
    const r = routes();
    const invalid = await r.send(publicPost({ ...(await validBody(r)), message: "short" }));
    expect(invalid.status).toBe(422);
    expect((await invalid.json()).error).toMatchObject({ code: "VALIDATION_FAILED", fieldErrors: { message: expect.any(Array) } });
    const body = await validBody(r);
    r.kit.clock.advance(2 * 60 * 60 * 1000);
    const expired = await r.send(publicPost(body));
    expect(expired.status).toBe(422);
    expect((await expired.json()).error.code).toBe("FORM_EXPIRED");
  });

  it("answers 429 with Retry-After after 5 messages in an hour", async () => {
    const r = routes();
    for (let i = 0; i < 5; i++) await r.send(publicPost(await validBody(r, { message: `رسالة رقم ${i} طويلة كفاية` })));
    const limited = await r.send(publicPost(await validBody(r, { message: "رسالة سادسة طويلة كفاية" })));
    expect(limited.status).toBe(429);
    expect(Number(limited.headers.get("Retry-After"))).toBeGreaterThan(0);
  });
});

describe("staff inbox routes (spec 09 §5)", () => {
  it("needs a session (401) and the messages permission (403)", async () => {
    const r = routes();
    expect((await r.list(staff("GET", "/api/contact-messages", undefined, "nobody"), undefined)).status).toBe(401);
    const denied = await r.list(staff("GET", "/api/contact-messages", undefined, "writer"), undefined);
    expect(denied.status).toBe(403);
    expect((await denied.json()).error.code).toBe("PERMISSION_DENIED");
  });

  it("lists with meta, opens, updates, bulk-archives and deletes", async () => {
    const r = routes();
    const a = await seedMessage(r.kit.messages, { contact: "99887766" });
    const b = await seedMessage(r.kit.messages);

    const listed = await (await r.list(staff("GET", "/api/contact-messages?status=unread&page=1"), undefined)).json();
    expect(listed.meta).toMatchObject({ total: 2, unread: 2 });
    expect(listed.data[0]).not.toHaveProperty("message");

    const opened = await (await r.get(staff("GET", `/api/contact-messages/${a.id}`), id(a.id))).json();
    expect(opened.data.replyLinks).toEqual({ whatsapp: "https://wa.me/96599887766", call: "tel:+96599887766" });

    const updated = await r.update(staff("PATCH", `/api/contact-messages/${a.id}`, { replied: true }), id(a.id));
    expect((await updated.json()).data).toMatchObject({ status: "read", repliedAt: expect.any(String) });
    expect((await r.update(staff("PATCH", `/api/contact-messages/${a.id}`, {}), id(a.id))).status).toBe(422);

    const bulk = await r.bulk(staff("POST", "/api/contact-messages/bulk", { ids: [a.id, b.id], action: "archive" }), undefined);
    expect((await bulk.json()).data).toEqual({ updated: 2, skipped: 0 });
    const refused = await r.update(staff("PATCH", `/api/contact-messages/${a.id}`, { status: "unread" }), id(a.id));
    expect([refused.status, (await refused.json()).error.code]).toEqual([409, "INBOX_TRANSITION_NOT_ALLOWED"]);

    expect((await r.remove(staff("DELETE", `/api/contact-messages/${a.id}`), id(a.id))).status).toBe(204);
    const gone = await r.get(staff("GET", `/api/contact-messages/${a.id}`), id(a.id));
    expect([gone.status, (await gone.json()).error.code]).toEqual([404, "CONTACT_MESSAGE_NOT_FOUND"]);
  });

  it("counts unread messages for the badge", async () => {
    const r = routes();
    await seedMessage(r.kit.messages);
    expect((await (await r.counts(staff("GET", "/api/inbox/counts"), undefined)).json()).data).toEqual({ messages: 1 });
    expect((await (await r.counts(staff("GET", "/api/inbox/counts", undefined, "writer"), undefined)).json()).data).toEqual({});
  });

  it("refuses cross-site writes", async () => {
    const r = routes();
    const a = await seedMessage(r.kit.messages);
    const request = new Request(`${SITE}/api/contact-messages/${a.id}`, { method: "PATCH", headers: { "x-test-actor": "editor", Origin: "https://evil.example", "Content-Type": "application/json" }, body: JSON.stringify({ status: "read" }) });
    expect((await r.update(request, id(a.id))).status).toBe(403);
  });
});

describe("reader data routes (spec 09 §5, owner only)", () => {
  it("refuses an editor with OWNER_ONLY", async () => {
    const r = routes();
    const response = await r.find(staff("GET", "/api/reader-data?q=reader@example.com"), undefined);
    expect([response.status, (await response.json()).error.code]).toEqual([403, "OWNER_ONLY"]);
  });

  it("finds and deletes for the owner, and checks the term", async () => {
    const r = routes();
    const request = await seedMessage(r.kit.messages, { type: "data_deletion" });
    const other = await seedMessage(r.kit.messages);
    const found = await (await r.find(staff("GET", `/api/reader-data?q=READER@example.com&requestId=${request.id}`, undefined, "owner"), undefined)).json();
    expect(found.data.map((match: { id: string }) => match.id)).toEqual([other.id]);
    expect((await r.find(staff("GET", "/api/reader-data?q=ab", undefined, "owner"), undefined)).status).toBe(422);

    const erased = await r.erase(staff("POST", "/api/reader-data/delete", { items: [{ kind: "contact_message", id: other.id }], requestId: request.id }, "owner"), undefined);
    expect((await erased.json()).data).toEqual({ deleted: { contact_message: 1 } });
    expect((await r.kit.messages.findById(request.id))?.status).toBe("archived");
  });
});
