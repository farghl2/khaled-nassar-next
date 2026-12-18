import { describe, expect, it, vi } from "vitest";
import { kuwaitToday, readRequestForm } from "../lib/read-form";
import { createRequestClient, type RequestPayload } from "../lib/request-client";

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const payload: RequestPayload = { name: "منى", contact: "mona@example.com", bookTitle: "ذاكرة الملح", bookLanguage: "ar", kinds: ["proofreading"], wordCount: null, deadline: null, note: null, language: "ar", website: "" };
const file = new File([new Uint8Array([0x25, 0x50, 0x44, 0x46])], "book.pdf", { type: "application/pdf" });
const started = { data: { uploadId: "u1", uploadUrl: "https://r2.example/u1", headers: { "Content-Type": "application/pdf" }, uploadToken: "tok" } };

function fakeFetch(answers: Response[]) {
  const calls: { url: string; body?: unknown }[] = [];
  const fetchImpl = vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, ...(init?.body ? { body: JSON.parse(String(init.body)) } : {}) });
    return answers.shift() ?? json(500, {});
  });
  return { fetchImpl, calls };
}

describe("request client", () => {
  it("uploads the sample with the ticket, then sends it with the request", async () => {
    const { fetchImpl, calls } = fakeFetch([json(200, { data: { ticket: "t1" } }), json(201, started), json(202, { data: { received: true } })]);
    const put = vi.fn(async (...args: unknown[]) => {
      (args[3] as (share: number) => void)(1);
      return 200;
    });
    const client = createRequestClient(fetchImpl, put);
    const progress = vi.fn();
    const upload = await client.upload(file, progress);
    expect(upload).toEqual({ kind: "uploaded", sample: { uploadId: "u1", uploadToken: "tok" } });
    expect(progress).toHaveBeenCalledWith(1);
    expect(calls[1]?.body).toEqual({ fileName: "book.pdf", contentType: "application/pdf", bytes: 4, ticket: "t1" });
    expect(await client.send(payload, { uploadId: "u1", uploadToken: "tok" })).toEqual({ kind: "sent" });
    expect(calls[2]?.body).toMatchObject({ sample: { uploadId: "u1", uploadToken: "tok" }, ticket: "t1" });
  });

  it("explains a refused file, a failed upload and a busy address", async () => {
    const put = vi.fn(async () => 403);
    const size = fakeFetch([json(200, { data: { ticket: "t" } }), json(422, { error: { code: "MEDIA_TOO_LARGE" } })]);
    expect(await createRequestClient(size.fetchImpl, put).upload(file, vi.fn())).toEqual({ kind: "rejected", reason: "size" });
    const type = fakeFetch([json(200, { data: { ticket: "t" } }), json(422, { error: { code: "MEDIA_TYPE_NOT_ALLOWED" } })]);
    expect(await createRequestClient(type.fetchImpl, put).upload(file, vi.fn())).toEqual({ kind: "rejected", reason: "type" });
    const storage = fakeFetch([json(200, { data: { ticket: "t" } }), json(201, started)]);
    expect(await createRequestClient(storage.fetchImpl, put).upload(file, vi.fn())).toEqual({ kind: "failed" });
    const busy = fakeFetch([json(200, { data: { ticket: "t" } }), json(429, {})]);
    expect(await createRequestClient(busy.fetchImpl, put).upload(file, vi.fn())).toEqual({ kind: "rate_limited" });
  });

  it("gets a new ticket once when the old one expired", async () => {
    const { fetchImpl, calls } = fakeFetch([json(200, { data: { ticket: "old" } }), json(422, { error: { code: "FORM_EXPIRED" } }), json(200, { data: { ticket: "new" } }), json(202, { data: { received: true } })]);
    expect(await createRequestClient(fetchImpl).send(payload, null)).toEqual({ kind: "sent" });
    expect(calls[3]?.body).toMatchObject({ ticket: "new" });
  });

  it("reports field errors, a sample to choose again and failures", async () => {
    const invalid = fakeFetch([json(200, { data: { ticket: "t" } }), json(422, { error: { code: "VALIDATION_FAILED", fieldErrors: { deadline: ["past"] } } })]);
    expect(await createRequestClient(invalid.fetchImpl).send(payload, null)).toEqual({ kind: "invalid", fields: ["deadline"] });
    const sample = fakeFetch([json(200, { data: { ticket: "t" } }), json(422, { error: { code: "SAMPLE_UPLOAD_INVALID" } })]);
    expect(await createRequestClient(sample.fetchImpl).send(payload, null)).toEqual({ kind: "sample_invalid" });
    const down = vi.fn(async () => {
      throw new Error("offline");
    });
    expect(await createRequestClient(down).send(payload, null)).toEqual({ kind: "failed" });
  });
});

describe("readRequestForm", () => {
  it("reads the fields, the checked kinds and optional values", () => {
    const data = new FormData();
    for (const [key, value] of Object.entries({ name: " منى ", contact: "mona@example.com", bookTitle: "كتاب", bookLanguage: "en", wordCount: "60,000", deadline: "", note: " ", website: "" })) data.set(key, value);
    data.append("kinds", "proofreading");
    data.append("kinds", "fact_checking");
    expect(readRequestForm(data, "ar")).toEqual({ name: "منى", contact: "mona@example.com", bookTitle: "كتاب", bookLanguage: "en", kinds: ["proofreading", "fact_checking"], wordCount: 60000, deadline: null, note: null, language: "ar", website: "" });
  });

  it("knows today in Kuwait", () => {
    expect(kuwaitToday(new Date("2026-12-18T22:30:00Z"))).toBe("2026-12-19");
  });
});
