import { beforeEach, describe, expect, it, vi } from "vitest";
import { API_ENDPOINTS } from "@/shared/api/endpoints";
import { httpClient } from "@/shared/api/http-client";
import { sectionsService } from "../services/sections.service";

vi.mock("@/shared/api/http-client", () => ({
  httpClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));

const section = { id: "s1", slug: "economy", nameAr: "اقتصاد", nameEn: "Economy" };

describe("Service Unit Test: sectionsService", () => {
  beforeEach(() => vi.clearAllMocks());

  it("list and get call their endpoints and unwrap the envelope", async () => {
    vi.mocked(httpClient.get).mockResolvedValueOnce({ data: { data: [section] } });
    expect(await sectionsService.list()).toEqual([section]);
    expect(httpClient.get).toHaveBeenCalledWith(API_ENDPOINTS.sections.list);

    vi.mocked(httpClient.get).mockResolvedValueOnce({ data: { data: section } });
    expect(await sectionsService.get("s1")).toEqual(section);
    expect(httpClient.get).toHaveBeenCalledWith(API_ENDPOINTS.sections.detail("s1"));
  });

  it("create, update and reorder send their payloads", async () => {
    const payload = { nameAr: "اقتصاد", nameEn: "Economy", slug: "economy" };
    vi.mocked(httpClient.post).mockResolvedValueOnce({ data: { data: section } });
    expect(await sectionsService.create(payload)).toEqual(section);
    expect(httpClient.post).toHaveBeenCalledWith(API_ENDPOINTS.sections.list, payload);

    vi.mocked(httpClient.patch).mockResolvedValueOnce({ data: { data: section } });
    await sectionsService.update("s1", { slug: "money" });
    expect(httpClient.patch).toHaveBeenCalledWith(API_ENDPOINTS.sections.detail("s1"), { slug: "money" });

    vi.mocked(httpClient.put).mockResolvedValueOnce({ data: { data: [section] } });
    expect(await sectionsService.reorder(["s1"])).toEqual([section]);
    expect(httpClient.put).toHaveBeenCalledWith(API_ENDPOINTS.sections.order, { sectionIds: ["s1"] });
  });

  it("remove deletes and passes on errors such as SECTION_HAS_ARTICLES", async () => {
    vi.mocked(httpClient.delete).mockResolvedValueOnce({ status: 204 });
    await sectionsService.remove("s1");
    expect(httpClient.delete).toHaveBeenCalledWith(API_ENDPOINTS.sections.detail("s1"));

    vi.mocked(httpClient.delete).mockRejectedValueOnce(new Error("SECTION_HAS_ARTICLES"));
    await expect(sectionsService.remove("s1")).rejects.toThrow("SECTION_HAS_ARTICLES");
  });

  it("checkSlug sends kind, slug and the id being edited as query params", async () => {
    vi.mocked(httpClient.get).mockResolvedValueOnce({ data: { data: { available: true } } });
    expect(await sectionsService.checkSlug({ kind: "sections", slug: "economy", excludeId: "s1" })).toEqual({ available: true });
    expect(httpClient.get).toHaveBeenCalledWith(API_ENDPOINTS.slugs.check, { params: { kind: "sections", slug: "economy", excludeId: "s1" } });
  });

  it("moveAndDelete posts the target section and returns how many articles moved", async () => {
    vi.mocked(httpClient.post).mockResolvedValueOnce({ data: { data: { movedArticleCount: 4 } } });
    expect(await sectionsService.moveAndDelete("s1", "s2")).toEqual({ movedArticleCount: 4 });
    expect(httpClient.post).toHaveBeenCalledWith(API_ENDPOINTS.sections.moveAndDelete("s1"), { toSectionId: "s2" });
  });
});
