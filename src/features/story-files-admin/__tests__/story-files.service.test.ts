import { beforeEach, describe, expect, it, vi } from "vitest";
import { API_ENDPOINTS } from "@/shared/api/endpoints";
import { httpClient } from "@/shared/api/http-client";
import { storyFilesService } from "../services/story-files.service";

vi.mock("@/shared/api/http-client", () => ({ httpClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), put: vi.fn(), delete: vi.fn() } }));

const file = { id: "f1", nameAr: "ملف" };

describe("Service Unit Test: storyFilesService", () => {
  beforeEach(() => vi.clearAllMocks());

  it("lists with only the filters that are set and keeps the active count", async () => {
    const meta = { page: 1, pageSize: 20, total: 1, activeCount: 7 };
    vi.mocked(httpClient.get).mockResolvedValueOnce({ data: { data: [file], meta } });
    expect(await storyFilesService.list({ status: "active", page: 1, pageSize: 20 })).toEqual({ items: [file], meta });
    expect(httpClient.get).toHaveBeenCalledWith(API_ENDPOINTS.storyFiles.list, { params: { page: 1, pageSize: 20, status: "active" } });
  });

  it("returns the file with the server's warnings on create and status changes", async () => {
    vi.mocked(httpClient.post).mockResolvedValue({ data: { data: file, meta: { warnings: ["MANY_ACTIVE_FILES"] } } });
    expect(await storyFilesService.create({ nameAr: "ملف" })).toEqual({ file, warnings: ["MANY_ACTIVE_FILES"] });
    expect(await storyFilesService.changeStatus("f1", "makePublic")).toEqual({ file, warnings: ["MANY_ACTIVE_FILES"] });
    expect(httpClient.post).toHaveBeenLastCalledWith(API_ENDPOINTS.storyFiles.makePublic("f1"));
  });

  it("uses the right method and path for slug, timeline and question changes", async () => {
    vi.mocked(httpClient.put).mockResolvedValue({ data: { data: file } });
    vi.mocked(httpClient.post).mockResolvedValue({ data: {} });
    await storyFilesService.changeSlug("f1", { slug: "new-slug", confirmRedirect: true });
    expect(httpClient.put).toHaveBeenCalledWith(API_ENDPOINTS.storyFiles.slug("f1"), { slug: "new-slug", confirmRedirect: true });
    await storyFilesService.moveEvent("f1", "e1", "up");
    expect(httpClient.post).toHaveBeenCalledWith(API_ENDPOINTS.storyFiles.moveTimelineEvent("f1", "e1"), { direction: "up" });
    await storyFilesService.reorderQuestions("f1", ["q2", "q1"]);
    expect(httpClient.put).toHaveBeenLastCalledWith(API_ENDPOINTS.storyFiles.questionOrder("f1"), { questionIds: ["q2", "q1"] });
    await storyFilesService.removeQuestion("f1", "q1");
    expect(httpClient.delete).toHaveBeenCalledWith(API_ENDPOINTS.storyFiles.question("f1", "q1"));
  });
});
