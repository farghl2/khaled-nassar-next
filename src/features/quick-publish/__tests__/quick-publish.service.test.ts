import { beforeEach, describe, expect, it, vi } from "vitest";
import { API_ENDPOINTS } from "@/shared/api/endpoints";
import { httpClient } from "@/shared/api/http-client";
import { quickPublishService } from "../services/quick-publish.service";

vi.mock("@/shared/api/http-client", () => ({
  httpClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));

const ok = (data: unknown) => ({ data: { data } });

describe("Service Unit Test: quickPublishService", () => {
  beforeEach(() => vi.clearAllMocks());

  it("sectionOptions GETs the section choices", async () => {
    vi.mocked(httpClient.get).mockResolvedValueOnce(ok([{ id: "s-1" }]));
    expect(await quickPublishService.sectionOptions()).toEqual([{ id: "s-1" }]);
    expect(httpClient.get).toHaveBeenCalledWith(API_ENDPOINTS.articles.sectionOptions);
  });

  it("publish POSTs the post with its client id as the Idempotency-Key", async () => {
    vi.mocked(httpClient.post).mockResolvedValueOnce(ok({ id: "a-1" }));
    const input = { clientId: "c-1", language: "ar" as const, headline: "عاجل", sectionId: "s-1", slug: "x", checklist: [] };
    expect(await quickPublishService.publish(input)).toEqual({ id: "a-1" });
    expect(httpClient.post).toHaveBeenCalledWith(API_ENDPOINTS.articles.quick, input, { headers: { "Idempotency-Key": "c-1" } });
  });

  it("shareText GETs the WhatsApp text and cards", async () => {
    vi.mocked(httpClient.get).mockResolvedValueOnce(ok({ text: "t" }));
    expect(await quickPublishService.shareText("a-1", "en")).toEqual({ text: "t" });
    expect(httpClient.get).toHaveBeenCalledWith(API_ENDPOINTS.articles.shareText("a-1", "en"));
  });

  it("propagates errors (offline, 409 slug taken)", async () => {
    vi.mocked(httpClient.post).mockRejectedValueOnce(new Error("Network Error"));
    await expect(quickPublishService.publish({ clientId: "c", language: "ar", headline: "h", sectionId: "s", slug: "x", checklist: [] })).rejects.toThrow("Network Error");
  });
});
