import { beforeEach, describe, expect, it, vi } from "vitest";
import { API_ENDPOINTS } from "@/shared/api/endpoints";
import { httpClient } from "@/shared/api/http-client";
import { storyFilePickerService } from "../services/story-file-picker.service";

vi.mock("@/shared/api/http-client", () => ({ httpClient: { get: vi.fn() } }));

const file = { id: "f1", nameAr: "ملف", nameEn: null, status: "active" };

describe("Service Unit Test: storyFilePickerService", () => {
  beforeEach(() => vi.clearAllMocks());

  it("asks for the options, with the search only when there is one", async () => {
    vi.mocked(httpClient.get).mockResolvedValue({ data: { data: [file] } });

    expect(await storyFilePickerService.options()).toEqual([file]);
    expect(httpClient.get).toHaveBeenCalledWith(API_ENDPOINTS.storyFiles.options, { params: {} });
    await storyFilePickerService.options("  غزو ");
    expect(httpClient.get).toHaveBeenLastCalledWith(API_ENDPOINTS.storyFiles.options, { params: { q: "غزو" } });
  });
});
