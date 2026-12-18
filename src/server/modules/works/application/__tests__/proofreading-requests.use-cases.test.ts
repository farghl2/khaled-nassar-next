import { describe, expect, it, vi } from "vitest";
import { PermissionDeniedError, RateLimitedError } from "@/server/platform/errors/application-errors";
import { FormExpiredError } from "@/server/platform/public-forms";
import { ProofreadingRequestNotFoundError, SampleDeletedError, SampleUploadInvalidError, WorksFieldError } from "../../domain/works-errors";
import {
  BulkUpdateProofreadingRequests,
  DeleteProofreadingRequest,
  GetProofreadingRequest,
  GetSampleDownload,
  ListProofreadingRequests,
  ProofreadingRequestsCounter,
  UpdateProofreadingRequest,
  type RequestsDeps,
} from "../proofreading-requests.use-cases";
import { ProofreadingRequestsReaderData, PurgeExpiredProofreadingRequests } from "../request-reader-data";
import { StartSampleUpload, SubmitProofreadingRequest, type SubmitProofreadingRequestInput } from "../submit-proofreading-request.use-case";
import { sampleUploadId } from "./fakes/in-memory-works";
import { actorWith, requestFields, seedRequest, worksKit, type WorksKit } from "./works-test-kit";

const staff = actorWith(["requests"]);
const mediaOnly = actorWith(["media"]);
const client = { ip: "203.0.113.9" };
const deps = (kit: WorksKit): RequestsDeps => kit;
const DAY = 24 * 60 * 60 * 1000;

async function submitter() {
  const kit = worksKit();
  const submit = new SubmitProofreadingRequest(kit.guard, kit.requests, kit.media, kit.alerts, kit.tx, kit.clock, kit.ids);
  const { ticket } = await kit.guard.issueTicket("proofreading", client);
  kit.clock.advance(5_000);
  const input = (overrides: Partial<SubmitProofreadingRequestInput> = {}): SubmitProofreadingRequestInput => ({ ...requestFields(), ticket, website: "", client, ...overrides });
  return { kit, submit, input, ticket };
}

describe("StartSampleUpload (spec 10 §2.1)", () => {
  it("needs a valid proofreading ticket", async () => {
    const { kit, ticket } = await submitter();
    const start = new StartSampleUpload(kit.guard, kit.media);
    const file = { fileName: "sample.pdf", contentType: "application/pdf", bytes: 2048, client };
    expect(await start.execute({ ...file, ticket })).toMatchObject({ uploadId: sampleUploadId(1), uploadToken: "token-1" });
    await expect(start.execute({ ...file, ticket: "forged" })).rejects.toThrow(FormExpiredError);
    const { ticket: contactTicket } = await kit.guard.issueTicket("contact", client);
    await expect(start.execute({ ...file, ticket: contactTicket })).rejects.toThrow(FormExpiredError);
  });

  it("allows 5 uploads an hour per address", async () => {
    const { kit, ticket } = await submitter();
    const start = new StartSampleUpload(kit.guard, kit.media);
    for (let i = 0; i < 5; i++) await start.execute({ fileName: "s.pdf", contentType: "application/pdf", bytes: 10, client, ticket });
    await expect(start.execute({ fileName: "s.pdf", contentType: "application/pdf", bytes: 10, client, ticket })).rejects.toThrow(RateLimitedError);
  });
});

describe("SubmitProofreadingRequest (R-WORK-03)", () => {
  it("saves the request unread with its sample and alerts staff", async () => {
    const { kit, submit, input, ticket } = await submitter();
    const upload = await new StartSampleUpload(kit.guard, kit.media).execute({ fileName: "sample.pdf", contentType: "application/pdf", bytes: 2048, client, ticket });
    expect(await submit.execute(input({ sample: { uploadId: upload.uploadId, uploadToken: upload.uploadToken }, wordCount: 60000 }))).toEqual({ received: true });
    const [saved] = [...kit.requests.rows.values()];
    expect(saved?.props).toMatchObject({ status: "unread", contact: "mona@example.com", sampleMediaId: sampleUploadId(1), wordCount: 60000 });
    expect(kit.alerts.alerts).toEqual([{ id: saved?.id }]);
  });

  it("refuses a wrong upload token and saves nothing", async () => {
    const { kit, submit, input } = await submitter();
    await expect(submit.execute(input({ sample: { uploadId: "upload-9", uploadToken: "x" } }))).rejects.toThrow(SampleUploadInvalidError);
    expect(kit.requests.rows.size).toBe(0);
  });

  it("checks fields before completing the upload", async () => {
    const { kit, submit, input, ticket } = await submitter();
    const upload = await new StartSampleUpload(kit.guard, kit.media).execute({ fileName: "s.pdf", contentType: "application/pdf", bytes: 10, client, ticket });
    await expect(submit.execute(input({ kinds: [], sample: { uploadId: upload.uploadId, uploadToken: upload.uploadToken } }))).rejects.toThrow(WorksFieldError);
    expect(kit.media.uploads.has(upload.uploadId)).toBe(true);
  });

  it("answers the same and saves nothing for a filled honeypot or a fast send", async () => {
    const { kit, submit, input } = await submitter();
    expect(await submit.execute(input({ website: "https://spam.example" }))).toEqual({ received: true });
    expect(kit.requests.rows.size).toBe(0);
    const fast = worksKit();
    const { ticket } = await fast.guard.issueTicket("proofreading", client);
    const quick = new SubmitProofreadingRequest(fast.guard, fast.requests, fast.media, fast.alerts, fast.tx, fast.clock, fast.ids);
    expect(await quick.execute({ ...requestFields(), ticket, website: "", client })).toEqual({ received: true });
    expect(fast.requests.rows.size).toBe(0);
  });

  it("saves a link-heavy note as spam without an alert", async () => {
    const { kit, submit, input } = await submitter();
    await submit.execute(input({ note: "http://a.example http://b.example http://c.example http://d.example" }));
    expect([...kit.requests.rows.values()][0]?.props.suspectedSpam).toBe(true);
    expect(kit.alerts.alerts).toEqual([]);
  });

  it("keeps the request when the alert fails", async () => {
    const { kit, submit, input } = await submitter();
    kit.alerts.fail = true;
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await submit.execute(input())).toEqual({ received: true });
    expect(kit.requests.rows.size).toBe(1);
    log.mockRestore();
  });

  it("limits sends per address: 3 an hour", async () => {
    const { submit } = await submitter();
    for (let i = 0; i < 3; i++) await submit.limit(client);
    await expect(submit.limit(client)).rejects.toThrow(RateLimitedError);
  });
});

describe("Inbox: proofreading requests (A-INBOX-01)", () => {
  it("lists newest first with the unread count; spam apart; search", async () => {
    const kit = worksKit();
    const old = await seedRequest(kit, {}, { at: new Date("2026-12-17T10:00:00Z") });
    const recent = await seedRequest(kit, { name: "سالم", bookTitle: "دليل" });
    await seedRequest(kit, {}, { spam: true });
    const list = new ListProofreadingRequests(kit.requests);
    const result = await list.execute(staff, { page: 1, pageSize: 20 });
    expect(result.items.map((item) => item.id)).toEqual([recent.id, old.id]);
    expect(result.meta).toEqual({ page: 1, pageSize: 20, total: 2, unread: 2 });
    expect((await list.execute(staff, { page: 1, pageSize: 20, spam: true })).items).toHaveLength(1);
    expect((await list.execute(staff, { page: 1, pageSize: 20, q: " دليل ", status: "unread" })).items.map((item) => item.id)).toEqual([recent.id]);
    expect(await new ProofreadingRequestsCounter(kit.requests).countUnread()).toBe(2);
    await expect(list.execute(mediaOnly, { page: 1, pageSize: 20 })).rejects.toThrow(PermissionDeniedError);
  });

  it("opens one with its sample, marks replied, archives", async () => {
    const kit = worksKit();
    kit.media.files.set("m1", { mediaId: "m1", fileName: "sample.docx", bytes: 4096, mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
    const request = await seedRequest(kit, {}, { sampleMediaId: "m1" });
    const view = await new GetProofreadingRequest(deps(kit)).execute(staff, { id: request.id });
    expect(view.sample).toEqual({ state: "attached", fileName: "sample.docx", bytes: 4096, mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
    expect(view.replyLinks).toEqual({ email: "mailto:mona@example.com" });
    const update = new UpdateProofreadingRequest(deps(kit));
    expect(await update.execute(staff, { id: request.id, replied: true })).toMatchObject({ status: "read" });
    expect((await update.execute(staff, { id: request.id, replied: false, status: "archived" })).repliedAt).toBeNull();
    expect(kit.audit.entries.at(-1)).toMatchObject({ action: "proofreading_request_updated", details: { from: "read", to: "archived" } });
    await expect(new GetProofreadingRequest(deps(kit)).execute(staff, { id: "nope" })).rejects.toThrow(ProofreadingRequestNotFoundError);
  });

  it("bulk marks unread ones read and archives, skipping the rest", async () => {
    const kit = worksKit();
    const a = await seedRequest(kit);
    const b = await seedRequest(kit);
    const bulk = new BulkUpdateProofreadingRequests(deps(kit));
    expect(await bulk.execute(staff, { ids: [a.id], action: "archive" })).toEqual({ updated: 1, skipped: 0 });
    expect(await bulk.execute(staff, { ids: [a.id, b.id, b.id], action: "read" })).toEqual({ updated: 1, skipped: 1 });
    expect(await bulk.execute(staff, { ids: ["missing"], action: "archive" })).toEqual({ updated: 0, skipped: 1 });
  });

  it("deletes a request with its sample", async () => {
    const kit = worksKit();
    const request = await seedRequest(kit, {}, { sampleMediaId: "m1" });
    await new DeleteProofreadingRequest(deps(kit)).execute(staff, { id: request.id });
    expect(kit.requests.rows.size).toBe(0);
    expect(kit.media.deleted).toEqual(["m1"]);
  });
});

describe("GetSampleDownload", () => {
  it("gives a short link to staff with requests (not media) and logs it", async () => {
    const kit = worksKit();
    kit.media.files.set("m1", { mediaId: "m1", fileName: "book.pdf", bytes: 10, mimeType: "application/pdf" });
    const request = await seedRequest(kit, {}, { sampleMediaId: "m1" });
    const link = await new GetSampleDownload(deps(kit)).execute(staff, { id: request.id });
    expect(link.url).toContain(encodeURIComponent("sample-ذاكرة الملح.pdf"));
    expect(kit.audit.actions()).toEqual(["proofreading_sample_downloaded"]);
    await expect(new GetSampleDownload(deps(kit)).execute(mediaOnly, { id: request.id })).rejects.toThrow(PermissionDeniedError);
  });

  it("explains a deleted sample, and a request without one is not found", async () => {
    const kit = worksKit();
    const deleted = await seedRequest(kit, {}, { sampleMediaId: "m1" });
    deleted.sampleDeleted(kit.clock.now());
    await expect(new GetSampleDownload(deps(kit)).execute(staff, { id: deleted.id })).rejects.toThrow(SampleDeletedError);
    expect((await new GetProofreadingRequest(deps(kit)).execute(staff, { id: deleted.id })).sample.state).toBe("deleted");
    const none = await seedRequest(kit);
    await expect(new GetSampleDownload(deps(kit)).execute(staff, { id: none.id })).rejects.toThrow(ProofreadingRequestNotFoundError);
    expect((await new GetProofreadingRequest(deps(kit)).execute(staff, { id: none.id })).sample).toEqual({ state: "none" });
  });
});

describe("Reader data and retention (T-LEGAL-02, spec 10 §2.5)", () => {
  it("finds by contact or name and deletes with samples", async () => {
    const kit = worksKit();
    const byEmail = await seedRequest(kit, {}, { sampleMediaId: "m9" });
    const byName = await seedRequest(kit, { name: "Faisal", contact: "+96511112222" });
    const provider = new ProofreadingRequestsReaderData(kit.requests, kit.media);
    expect((await provider.find({ contacts: ["mona@example.com"], name: null }, 10)).map((match) => match.id)).toEqual([byEmail.id]);
    const [match] = await provider.find({ contacts: ["faisal"], name: "fais" }, 10);
    expect(match).toMatchObject({ kind: "proofreading_request", id: byName.id, summary: "Faisal · +96511112222 · ذاكرة الملح" });
    expect(await provider.delete([byEmail.id, "missing"])).toBe(1);
    expect(kit.media.deleted).toEqual(["m9"]);
  });

  it("deletes expired requests and old samples, one day after each limit", async () => {
    const kit = worksKit(new Date("2025-01-01T00:00:00Z"));
    const neverArchived = await seedRequest(kit);
    const spam = await seedRequest(kit, {}, { spam: true });
    const archived = await seedRequest(kit, {}, { sampleMediaId: "m1" });
    archived.moveTo("archived", kit.clock.now());
    const purge = new PurgeExpiredProofreadingRequests(kit.requests, kit.media, kit.audit, kit.tx, kit.clock);

    kit.clock.advance(29 * DAY);
    expect(await purge.execute()).toEqual({ proofreadingRequests: 0, proofreadingSamples: 0 });
    kit.clock.advance(2 * DAY);
    expect(await purge.execute()).toEqual({ proofreadingRequests: 1, proofreadingSamples: 0 });
    expect(kit.requests.rows.has(spam.id)).toBe(false);

    kit.clock.advance(60 * DAY);
    expect(await purge.execute()).toEqual({ proofreadingRequests: 0, proofreadingSamples: 1 });
    expect(archived.props).toMatchObject({ sampleMediaId: null });
    expect(archived.props.sampleDeletedAt).not.toBeNull();

    kit.clock.advance(300 * DAY);
    expect(await purge.execute()).toEqual({ proofreadingRequests: 1, proofreadingSamples: 0 });
    expect(kit.requests.rows.has(archived.id)).toBe(false);
    expect(kit.requests.rows.has(neverArchived.id)).toBe(true);
    kit.clock.advance(400 * DAY);
    await purge.execute();
    expect(kit.requests.rows.size).toBe(0);
    expect(kit.audit.actions().every((action) => action === "reader_data_purged")).toBe(true);
  });
});
