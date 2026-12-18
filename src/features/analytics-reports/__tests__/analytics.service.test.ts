import { beforeEach, describe, expect, it, vi } from "vitest";
import { API_ENDPOINTS } from "@/shared/api/endpoints";
import { httpClient } from "@/shared/api/http-client";
import { analyticsService, queryParams } from "../services/analytics.service";

vi.mock("@/shared/api/http-client", () => ({ httpClient: { get: vi.fn() } }));

describe("Service Unit Test: analyticsService", () => {
  beforeEach(() => vi.clearAllMocks());
  const query = { range: "custom", from: "2026-12-01", to: "2026-12-07", compare: "none", language: "ar" } as const;

  it("asks for a report with only the set parts of the query", async () => {
    vi.mocked(httpClient.get).mockResolvedValue({ data: { data: { data: null, sources: [] } } });
    expect(await analyticsService.report("overview", { ...query, section: "" } as never)).toEqual({ data: null, sources: [] });
    expect(httpClient.get).toHaveBeenCalledWith(API_ENDPOINTS.analytics.report("overview"), { params: query, timeout: 45_000 });
  });

  it("reads an article, real time and the home card", async () => {
    vi.mocked(httpClient.get).mockResolvedValue({ data: { data: { data: null, sources: [] } } });
    await analyticsService.article("a1", query);
    expect(httpClient.get).toHaveBeenLastCalledWith("/analytics/content/a1", { params: query, timeout: 45_000 });
    await analyticsService.realtime("en");
    expect(httpClient.get).toHaveBeenLastCalledWith("/analytics/realtime", { params: { language: "en" } });
    await analyticsService.homeCard();
    expect(httpClient.get).toHaveBeenLastCalledWith("/analytics/home-card");
  });

  it("builds the CSV link", () => {
    expect(analyticsService.csvHref("content", { ...query, sort: "views", page: 2 })).toBe("/api/analytics/export/content?range=custom&from=2026-12-01&to=2026-12-07&compare=none&language=ar&sort=views&page=2");
    expect(queryParams({ range: "7d", storyFile: undefined })).toEqual({ range: "7d" });
  });
});
