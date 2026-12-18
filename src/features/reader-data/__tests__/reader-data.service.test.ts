import { beforeEach, describe, expect, it, vi } from "vitest";
import { API_ENDPOINTS } from "@/shared/api/endpoints";
import { httpClient } from "@/shared/api/http-client";
import { readerDataService } from "../services/reader-data.service";

vi.mock("@/shared/api/http-client", () => ({ httpClient: { get: vi.fn(), post: vi.fn() } }));

describe("Service Unit Test: readerDataService", () => {
  beforeEach(() => vi.clearAllMocks());

  it("finds by the typed text, with the request id only when there is one", async () => {
    vi.mocked(httpClient.get).mockResolvedValue({ data: { data: [] } });
    await readerDataService.find("sara@example.com");
    expect(httpClient.get).toHaveBeenLastCalledWith(API_ENDPOINTS.readerData.find, { params: { q: "sara@example.com" } });
    await readerDataService.find("99887766", "r1");
    expect(httpClient.get).toHaveBeenLastCalledWith(API_ENDPOINTS.readerData.find, { params: { q: "99887766", requestId: "r1" } });
  });

  it("deletes the chosen items and returns the counts", async () => {
    vi.mocked(httpClient.post).mockResolvedValue({ data: { data: { deleted: { contact_message: 2 } } } });
    const payload = { items: [{ kind: "contact_message" as const, id: "m1" }], requestId: "r1" };
    expect(await readerDataService.remove(payload)).toEqual({ deleted: { contact_message: 2 } });
    expect(httpClient.post).toHaveBeenCalledWith(API_ENDPOINTS.readerData.delete, payload);
  });
});
