import { beforeEach, describe, expect, it, vi } from "vitest";
import { API_ENDPOINTS } from "@/shared/api/endpoints";
import { httpClient } from "@/shared/api/http-client";
import { tagsService } from "../services/tags.service";

vi.mock("@/shared/api/http-client", () => ({
  httpClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

const tag = { id: "t1", slug: "kuwait", nameAr: "الكويت", nameEn: "Kuwait", kind: "place" };

describe("Service Unit Test: tagsService", () => {
  beforeEach(() => vi.clearAllMocks());

  it("list sends the filters and returns items with paging meta", async () => {
    const meta = { page: 2, pageSize: 24, total: 30 };
    vi.mocked(httpClient.get).mockResolvedValueOnce({ data: { data: [tag], meta } });

    expect(await tagsService.list({ q: "kuw", kind: "place", sort: "name", page: 2 })).toEqual({ items: [tag], meta });
    expect(httpClient.get).toHaveBeenCalledWith(API_ENDPOINTS.tags.list, { params: { q: "kuw", kind: "place", sort: "name", page: 2 } });
  });

  it("suggest joins the ids to leave out", async () => {
    vi.mocked(httpClient.get).mockResolvedValueOnce({ data: { data: [tag] } });

    expect(await tagsService.suggest("kuw", ["a", "b"])).toEqual([tag]);
    expect(httpClient.get).toHaveBeenCalledWith(API_ENDPOINTS.tags.suggestions, { params: { q: "kuw", limit: 8, excludeIds: "a,b" } });

    vi.mocked(httpClient.get).mockResolvedValueOnce({ data: { data: [] } });
    await tagsService.suggest("kuw");
    expect(httpClient.get).toHaveBeenLastCalledWith(API_ENDPOINTS.tags.suggestions, { params: { q: "kuw", limit: 8 } });
  });

  it("get, create and update call their endpoints", async () => {
    vi.mocked(httpClient.get).mockResolvedValueOnce({ data: { data: tag } });
    expect(await tagsService.get("t1")).toEqual(tag);
    expect(httpClient.get).toHaveBeenCalledWith(API_ENDPOINTS.tags.detail("t1"));

    const payload = { nameAr: "الكويت", nameEn: "Kuwait", kind: "place" as const, slug: "kuwait" };
    vi.mocked(httpClient.post).mockResolvedValueOnce({ data: { data: tag } });
    expect(await tagsService.create(payload)).toEqual(tag);
    expect(httpClient.post).toHaveBeenCalledWith(API_ENDPOINTS.tags.list, payload);

    vi.mocked(httpClient.patch).mockResolvedValueOnce({ data: { data: tag } });
    await tagsService.update("t1", { wikidataId: "Q817" });
    expect(httpClient.patch).toHaveBeenCalledWith(API_ENDPOINTS.tags.detail("t1"), { wikidataId: "Q817" });
  });

  it("passes on errors such as TAG_NAME_TAKEN", async () => {
    vi.mocked(httpClient.post).mockRejectedValueOnce(new Error("TAG_NAME_TAKEN"));
    await expect(tagsService.create({ nameAr: "س", nameEn: "X", slug: "x" })).rejects.toThrow("TAG_NAME_TAKEN");
  });

  it("checkSlug asks for the tags kind", async () => {
    vi.mocked(httpClient.get).mockResolvedValueOnce({ data: { data: { available: true } } });
    await tagsService.checkSlug({ kind: "tags", slug: "kuwait" });
    expect(httpClient.get).toHaveBeenCalledWith(API_ENDPOINTS.slugs.check, { params: { kind: "tags", slug: "kuwait" } });
  });

  it("remove and merge call their endpoints and return the counts", async () => {
    vi.mocked(httpClient.delete).mockResolvedValueOnce({ data: { data: { removedFromArticleCount: 3 } } });
    expect(await tagsService.remove("t1")).toEqual({ removedFromArticleCount: 3 });
    expect(httpClient.delete).toHaveBeenCalledWith(API_ENDPOINTS.tags.detail("t1"));

    const result = { keptTag: tag, movedArticleCount: 2 };
    vi.mocked(httpClient.post).mockResolvedValueOnce({ data: { data: result } });
    expect(await tagsService.merge({ mergeTagId: "t2", keepTagId: "t1" })).toEqual(result);
    expect(httpClient.post).toHaveBeenCalledWith(API_ENDPOINTS.tags.merge, { mergeTagId: "t2", keepTagId: "t1" });

    vi.mocked(httpClient.post).mockRejectedValueOnce(new Error("TAG_MERGE_NOT_ALLOWED"));
    await expect(tagsService.merge({ mergeTagId: "t2", keepTagId: "t1" })).rejects.toThrow("TAG_MERGE_NOT_ALLOWED");
  });
});
