import { beforeEach, describe, expect, it, vi } from "vitest";
import { API_ENDPOINTS } from "@/shared/api/endpoints";
import { httpClient } from "@/shared/api/http-client";
import { articlePickerService } from "../services/article-picker.service";

vi.mock("@/shared/api/http-client", () => ({ httpClient: { get: vi.fn() } }));

const article = (id: string, archivedAt: string | null, translations: { language: "ar" | "en"; status: string; title: string }[]) => ({ id, archivedAt, translations });

describe("Service Unit Test: articlePickerService", () => {
  beforeEach(() => vi.clearAllMocks());

  it("searches headlines, leaves out archived articles and says where each is published", async () => {
    vi.mocked(httpClient.get).mockResolvedValueOnce({
      data: {
        data: [
          article("a1", null, [{ language: "ar", status: "published", title: "عنوان" }, { language: "en", status: "draft", title: "Title" }]),
          article("a2", "2026-12-01T00:00:00Z", [{ language: "ar", status: "published", title: "قديم" }]),
        ],
      },
    });
    expect(await articlePickerService.search("عنو")).toEqual([{ id: "a1", title: "عنوان", published: ["ar"] }]);
    expect(httpClient.get).toHaveBeenCalledWith(API_ENDPOINTS.articles.list, { params: { q: "عنو", pageSize: 8 } });
  });
});
