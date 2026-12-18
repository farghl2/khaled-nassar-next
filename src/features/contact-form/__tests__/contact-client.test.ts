import { describe, expect, it, vi } from "vitest";
import { createContactClient, type ContactPayload } from "../lib/contact-client";
import { clearDraft, loadDraft, saveDraft } from "../lib/draft";

const payload: ContactPayload = { type: "general", name: "سارة", contact: "99887766", message: "عندي معلومة عن الموضوع", language: "ar", website: "" };
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function fakeFetch(answers: Response[]) {
  const calls: { url: string; body?: unknown }[] = [];
  const fetchImpl = vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, ...(init?.body ? { body: JSON.parse(String(init.body)) } : {}) });
    const next = answers.shift();
    if (!next) throw new Error("offline");
    return next;
  });
  return { fetchImpl, calls };
}

describe("contact form client (spec 09 §2.6, F-R09)", () => {
  it("fetches one ticket on first focus and sends it with the message", async () => {
    const { fetchImpl, calls } = fakeFetch([json(200, { data: { ticket: "t1" } }), json(202, { data: { received: true } })]);
    const client = createContactClient(fetchImpl);
    client.prepare();
    client.prepare();
    expect(await client.send(payload)).toEqual({ kind: "sent" });
    expect(calls.map((call) => call.url)).toEqual(["/api/public/forms/ticket?form=contact", "/api/public/contact-messages"]);
    expect(calls[1]?.body).toMatchObject({ ...payload, ticket: "t1" });
  });

  it("gets a new ticket and retries once when the form expired", async () => {
    const { fetchImpl, calls } = fakeFetch([
      json(200, { data: { ticket: "old" } }),
      json(422, { error: { code: "FORM_EXPIRED", message: "expired" } }),
      json(200, { data: { ticket: "new" } }),
      json(202, { data: { received: true } }),
    ]);
    expect(await createContactClient(fetchImpl).send(payload)).toEqual({ kind: "sent" });
    expect(calls[3]?.body).toMatchObject({ ticket: "new" });
  });

  it("says when the reader sent too many, when fields are wrong, and when the network failed", async () => {
    expect(await createContactClient(fakeFetch([json(200, { data: { ticket: "t" } }), json(429, { error: { code: "RATE_LIMITED" } })]).fetchImpl).send(payload)).toEqual({ kind: "rate_limited" });
    expect(
      await createContactClient(fakeFetch([json(200, { data: { ticket: "t" } }), json(422, { error: { code: "VALIDATION_FAILED", fieldErrors: { message: ["short"] } } })]).fetchImpl).send(payload),
    ).toEqual({ kind: "invalid", fields: ["message"] });
    expect(await createContactClient(fakeFetch([json(200, { data: { ticket: "t" } })]).fetchImpl).send(payload)).toEqual({ kind: "failed" });
  });

  it("still sends when the ticket can't be fetched (the server decides)", async () => {
    const { fetchImpl, calls } = fakeFetch([json(503, {}), json(202, { data: { received: true } })]);
    expect(await createContactClient(fetchImpl).send(payload)).toEqual({ kind: "sent" });
    expect(calls[1]?.body).toMatchObject({ ticket: "" });
  });
});

describe("contact form draft", () => {
  it("keeps typed text until it is sent, and ignores broken storage", () => {
    const store = new Map<string, string>();
    const storage = { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => void store.set(key, value), removeItem: (key: string) => void store.delete(key) };
    saveDraft(storage, { name: "سارة", contact: "", message: "مرحبا", type: "tip" });
    expect(loadDraft(storage)).toEqual({ name: "سارة", contact: "", message: "مرحبا", type: "tip" });
    clearDraft(storage);
    expect(loadDraft(storage)).toEqual({ name: "", contact: "", message: "", type: "" });
    store.set("kn:contact-draft", "{broken");
    expect(loadDraft(storage).message).toBe("");
    expect(loadDraft(undefined).name).toBe("");
  });
});
