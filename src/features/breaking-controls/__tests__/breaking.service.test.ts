import { beforeEach, describe, expect, it, vi } from "vitest";
import { API_ENDPOINTS } from "@/shared/api/endpoints";
import { httpClient } from "@/shared/api/http-client";
import { breakingService } from "../services/breaking.service";

vi.mock("@/shared/api/http-client", () => ({ httpClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), put: vi.fn(), delete: vi.fn() } }));

const alert = { id: "b1", language: "ar", articleId: "a1", liveCoverageId: null, headline: "عاجل", href: "/ar/articles/x", startsAt: "2026-12-13T09:00:00.000Z", endsAt: "2026-12-13T15:00:00.000Z", isActive: true, createdBy: null };
const failure = Object.assign(new Error("Request failed"), { response: { status: 409, data: { error: { code: "BREAKING_ACTIVE" } } } });

describe("Service Unit Test: breakingService", () => {
  beforeEach(() => vi.clearAllMocks());

  it("current GETs the banner of the language, or null", async () => {
    vi.mocked(httpClient.get).mockResolvedValueOnce({ data: { data: alert } }).mockResolvedValueOnce({ data: { data: null } });
    expect(await breakingService.current("ar")).toEqual(alert);
    expect(httpClient.get).toHaveBeenCalledWith(API_ENDPOINTS.breaking.current, { params: { language: "ar" } });
    expect(await breakingService.current("en")).toBeNull();
  });

  it("history GETs the banners with only the filters that are set, and the meta", async () => {
    const meta = { page: 1, pageSize: 20, total: 1 };
    vi.mocked(httpClient.get).mockResolvedValueOnce({ data: { data: [alert], meta } });
    expect(await breakingService.history({ page: 1, pageSize: 20 })).toEqual({ items: [alert], meta });
    expect(httpClient.get).toHaveBeenCalledWith(API_ENDPOINTS.breaking.list, { params: { page: 1, pageSize: 20 } });
  });

  it("show POSTs the banner; a 409 reaches the caller", async () => {
    vi.mocked(httpClient.post).mockResolvedValueOnce({ data: { data: alert } }).mockRejectedValueOnce(failure);
    const payload = { language: "ar" as const, articleId: "11111111-1111-4111-8111-111111111111", durationHours: 6 as const };
    expect(await breakingService.show(payload)).toEqual(alert);
    expect(httpClient.post).toHaveBeenCalledWith(API_ENDPOINTS.breaking.list, payload);
    await expect(breakingService.show(payload)).rejects.toBe(failure);
  });

  it("change PATCHes the banner and hide POSTs to its hide path", async () => {
    vi.mocked(httpClient.patch).mockResolvedValueOnce({ data: { data: alert } });
    vi.mocked(httpClient.post).mockResolvedValueOnce({ data: { data: { ...alert, isActive: false } } });
    expect(await breakingService.change("b1", { durationHours: 3 })).toEqual(alert);
    expect(httpClient.patch).toHaveBeenCalledWith(API_ENDPOINTS.breaking.detail("b1"), { durationHours: 3 });
    expect(await breakingService.hide("b1")).toMatchObject({ isActive: false });
    expect(httpClient.post).toHaveBeenCalledWith(API_ENDPOINTS.breaking.hide("b1"));
  });

  it("articleOptions searches breaking articles in the language", async () => {
    const options = [{ articleId: "a1", slug: "ring-road", title: "عاجل", publishedAt: "2026-12-13T09:00:00.000Z" }];
    vi.mocked(httpClient.get).mockResolvedValueOnce({ data: { data: options } });
    expect(await breakingService.articleOptions("ar", "طريق")).toEqual(options);
    expect(httpClient.get).toHaveBeenCalledWith(API_ENDPOINTS.breaking.articleOptions, { params: { language: "ar", q: "طريق" } });
  });

  it("propagates server errors", async () => {
    vi.mocked(httpClient.get).mockRejectedValueOnce(failure);
    await expect(breakingService.current("ar")).rejects.toBe(failure);
  });
});
