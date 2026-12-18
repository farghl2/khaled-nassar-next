import { beforeEach, describe, expect, it, vi } from "vitest";
import { API_ENDPOINTS } from "@/shared/api/endpoints";
import { httpClient } from "@/shared/api/http-client";
import { inboxService, requestsService } from "../services/inbox.service";
import { applyMessageChange } from "../lib/optimistic";

vi.mock("@/shared/api/http-client", () => ({ httpClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));

const item = { id: "m1", status: "unread", repliedAt: null } as never;

describe("Service Unit Test: inboxService", () => {
  beforeEach(() => vi.clearAllMocks());

  it("lists with only the filters that are set, spam as text, and keeps the unread count", async () => {
    const meta = { page: 1, pageSize: 20, total: 1, unread: 4 };
    vi.mocked(httpClient.get).mockResolvedValueOnce({ data: { data: [item], meta } });
    expect(await inboxService.list({ status: "unread", spam: false })).toEqual({ items: [item], meta });
    expect(httpClient.get).toHaveBeenCalledWith(API_ENDPOINTS.contactMessages.list, { params: { page: 1, pageSize: 20, status: "unread", spam: "false" } });
  });

  it("reads the counts, changes one message, bulk-updates and deletes with the right method and path", async () => {
    vi.mocked(httpClient.get).mockResolvedValueOnce({ data: { data: { messages: 3 } } });
    expect(await inboxService.counts()).toEqual({ messages: 3 });
    expect(httpClient.get).toHaveBeenCalledWith(API_ENDPOINTS.inbox.counts);
    vi.mocked(httpClient.patch).mockResolvedValueOnce({ data: { data: item } });
    await inboxService.update("m1", { status: "archived" });
    expect(httpClient.patch).toHaveBeenCalledWith(API_ENDPOINTS.contactMessages.detail("m1"), { status: "archived" });
    vi.mocked(httpClient.post).mockResolvedValueOnce({ data: { data: { updated: 2, skipped: 0 } } });
    expect(await inboxService.bulk({ ids: ["m1", "m2"], action: "read" })).toEqual({ updated: 2, skipped: 0 });
    await inboxService.remove("m1");
    expect(httpClient.delete).toHaveBeenCalledWith(API_ENDPOINTS.contactMessages.detail("m1"));
  });
});

describe("Service Unit Test: requestsService", () => {
  beforeEach(() => vi.clearAllMocks());

  it("lists, opens, changes, bulk-updates, deletes and asks for a sample link on the right paths", async () => {
    const meta = { page: 2, pageSize: 20, total: 21, unread: 1 };
    vi.mocked(httpClient.get).mockResolvedValueOnce({ data: { data: [item], meta } });
    expect(await requestsService.list({ spam: true, q: "salt", page: 2 })).toEqual({ items: [item], meta });
    expect(httpClient.get).toHaveBeenCalledWith(API_ENDPOINTS.proofreadingRequests.list, { params: { page: 2, pageSize: 20, spam: "true", q: "salt" } });
    vi.mocked(httpClient.get).mockResolvedValueOnce({ data: { data: [item] } });
    expect((await requestsService.list({})).meta).toEqual({ page: 1, pageSize: 20, total: 1, unread: 0 });
    vi.mocked(httpClient.get).mockResolvedValueOnce({ data: { data: item } });
    expect(await requestsService.get("r1")).toBe(item);
    vi.mocked(httpClient.patch).mockResolvedValueOnce({ data: { data: item } });
    await requestsService.update("r1", { replied: true });
    expect(httpClient.patch).toHaveBeenCalledWith(API_ENDPOINTS.proofreadingRequests.detail("r1"), { replied: true });
    vi.mocked(httpClient.post).mockResolvedValueOnce({ data: { data: { updated: 1, skipped: 0 } } });
    await requestsService.bulk({ ids: ["r1"], action: "archive" });
    expect(httpClient.post).toHaveBeenCalledWith(API_ENDPOINTS.proofreadingRequests.bulk, { ids: ["r1"], action: "archive" });
    vi.mocked(httpClient.post).mockResolvedValueOnce({ data: { data: { url: "https://r2.example/x", expiresAt: "2026-12-18T10:05:00.000Z" } } });
    expect((await requestsService.sampleLink("r1")).url).toBe("https://r2.example/x");
    expect(httpClient.post).toHaveBeenLastCalledWith(API_ENDPOINTS.proofreadingRequests.sampleLink("r1"));
    await requestsService.remove("r1");
    expect(httpClient.delete).toHaveBeenCalledWith(API_ENDPOINTS.proofreadingRequests.detail("r1"));
  });
});

describe("optimistic message changes (Rule 4)", () => {
  const now = new Date("2026-12-18T10:00:00Z");

  it("applies a status or replied change the way the server will", () => {
    const message = { id: "m1", status: "unread", repliedAt: null, statusChangedAt: "2026-12-01T00:00:00.000Z" } as never;
    expect(applyMessageChange(message, { status: "read" }, now)).toMatchObject({ status: "read", statusChangedAt: now.toISOString() });
    expect(applyMessageChange(message, { replied: true }, now)).toMatchObject({ status: "read", repliedAt: now.toISOString() });
    expect(applyMessageChange(message, { status: "archived" }, now)).toMatchObject({ status: "archived" });
    expect(applyMessageChange({ ...(message as object), repliedAt: "x" } as never, { replied: false }, now)).toMatchObject({ repliedAt: null });
  });
});
