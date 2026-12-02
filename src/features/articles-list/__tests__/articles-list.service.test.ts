import { beforeEach, describe, expect, it, vi } from "vitest";
import { API_ENDPOINTS } from "@/shared/api/endpoints";
import { httpClient } from "@/shared/api/http-client";
import { articlesListService } from "../services/articles-list.service";

vi.mock("@/shared/api/http-client", () => ({
  httpClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));

describe("Service Unit Test: articlesListService", () => {
  beforeEach(() => vi.clearAllMocks());

  it("list GETs API_ENDPOINTS.articles.list with only the filters that are set", async () => {
    const data = [{ id: "a-1" }];
    const meta = { page: 2, pageSize: 20, total: 21, waitingForReview: 1 };
    vi.mocked(httpClient.get).mockResolvedValueOnce({ data: { data, meta } });

    const result = await articlesListService.list({ q: "law", status: "published", language: "ar", type: "news", missingTranslation: true, page: 2, pageSize: 20 });

    expect(httpClient.get).toHaveBeenCalledWith(API_ENDPOINTS.articles.list, {
      params: { q: "law", status: "published", language: "ar", type: "news", missingTranslation: "true", page: 2, pageSize: 20 },
    });
    expect(result).toEqual({ items: data, meta });
  });

  it("list falls back to an empty meta and sends no params without filters", async () => {
    vi.mocked(httpClient.get).mockResolvedValueOnce({ data: { data: [] } });
    const result = await articlesListService.list();
    expect(httpClient.get).toHaveBeenCalledWith(API_ENDPOINTS.articles.list, { params: {} });
    expect(result.meta).toEqual({ page: 1, pageSize: 20, total: 0, waitingForReview: 0 });
  });

  it("create POSTs the language, type and section and returns the editor view", async () => {
    vi.mocked(httpClient.post).mockResolvedValueOnce({ data: { data: { id: "a-1" } } });
    const view = await articlesListService.create({ language: "en", type: "analysis" });
    expect(httpClient.post).toHaveBeenCalledWith(API_ENDPOINTS.articles.list, { language: "en", type: "analysis" });
    expect(view).toEqual({ id: "a-1" });
  });

  it("propagates API errors", async () => {
    vi.mocked(httpClient.get).mockRejectedValueOnce(new Error("422"));
    await expect(articlesListService.list()).rejects.toThrow("422");
    vi.mocked(httpClient.post).mockRejectedValueOnce(new Error("403"));
    await expect(articlesListService.create({ language: "ar" })).rejects.toThrow("403");
  });
});
