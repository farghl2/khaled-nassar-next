import { beforeEach, describe, expect, it, vi } from "vitest";
import { API_ENDPOINTS } from "@/shared/api/endpoints";
import { httpClient } from "@/shared/api/http-client";
import { briefService } from "../services/brief.service";

vi.mock("@/shared/api/http-client", () => ({ httpClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), put: vi.fn(), delete: vi.fn() } }));

const brief = { id: "b1", language: "ar", briefDate: "2026-12-02", status: "draft", items: [] };
const checklist = [{ questionId: "11111111-1111-4111-8111-111111111111", answer: false }];

describe("Service Unit Test: briefService", () => {
  beforeEach(() => vi.clearAllMocks());

  it("list GETs the briefs with only the filters that are set", async () => {
    const meta = { page: 1, pageSize: 20, total: 1 };
    vi.mocked(httpClient.get).mockResolvedValueOnce({ data: { data: [brief], meta } });
    expect(await briefService.list({ language: "en", page: 1, pageSize: 20 })).toEqual({ items: [brief], meta });
    expect(httpClient.get).toHaveBeenCalledWith(API_ENDPOINTS.briefs.list, { params: { page: 1, pageSize: 20, language: "en" } });
  });

  it("create POSTs the language and returns the brief", async () => {
    vi.mocked(httpClient.post).mockResolvedValueOnce({ data: { data: brief } });
    expect(await briefService.create({ language: "ar" })).toEqual(brief);
    expect(httpClient.post).toHaveBeenCalledWith(API_ENDPOINTS.briefs.list, { language: "ar" });
  });

  it("get and save use the brief's path; save sends the loaded version", async () => {
    vi.mocked(httpClient.get).mockResolvedValueOnce({ data: { data: brief } });
    vi.mocked(httpClient.patch).mockResolvedValueOnce({ data: { data: brief } });
    expect(await briefService.get("b1")).toEqual(brief);
    expect(httpClient.get).toHaveBeenCalledWith(API_ENDPOINTS.briefs.detail("b1"));
    const payload = { version: "2026-12-01T15:00:00.000Z", items: [{ whatHappened: "شنو صار", whyItMatters: "ليش يهمك" }] };
    expect(await briefService.save("b1", payload)).toEqual(brief);
    expect(httpClient.patch).toHaveBeenCalledWith(API_ENDPOINTS.briefs.detail("b1"), payload);
  });

  it("schedule and publish POST the checklist answers; cancel and unpublish POST nothing", async () => {
    vi.mocked(httpClient.post).mockResolvedValue({ data: { data: brief } });
    await briefService.schedule("b1", { scheduledAt: "2026-12-02T04:00:00.000Z", checklist, confirmRisky: false });
    expect(httpClient.post).toHaveBeenCalledWith(API_ENDPOINTS.briefs.schedule("b1"), { scheduledAt: "2026-12-02T04:00:00.000Z", checklist, confirmRisky: false });
    await briefService.publish("b1", { checklist, confirmRisky: true });
    expect(httpClient.post).toHaveBeenCalledWith(API_ENDPOINTS.briefs.publish("b1"), { checklist, confirmRisky: true });
    await briefService.cancelSchedule("b1");
    expect(httpClient.post).toHaveBeenCalledWith(API_ENDPOINTS.briefs.cancelSchedule("b1"));
    await briefService.unpublish("b1");
    expect(httpClient.post).toHaveBeenLastCalledWith(API_ENDPOINTS.briefs.unpublish("b1"));
  });

  it("remove DELETEs the brief", async () => {
    vi.mocked(httpClient.delete).mockResolvedValueOnce({ data: undefined });
    await briefService.remove("b1");
    expect(httpClient.delete).toHaveBeenCalledWith(API_ENDPOINTS.briefs.detail("b1"));
  });

  it("articleOptions searches in the brief's language", async () => {
    const options = [{ articleId: "a1", slug: "media-law", title: "قانون", publishedAt: "2026-12-01T10:00:00.000Z", prefill: { whatHappened: "x", whyItMatters: null } }];
    vi.mocked(httpClient.get).mockResolvedValueOnce({ data: { data: options } });
    expect(await briefService.articleOptions("ar", "قانون")).toEqual(options);
    expect(httpClient.get).toHaveBeenCalledWith(API_ENDPOINTS.briefs.articleOptions, { params: { language: "ar", q: "قانون" } });
  });

  it("reads the checklist questions and the usual time from their own endpoints", async () => {
    vi.mocked(httpClient.get).mockResolvedValueOnce({ data: { data: [] } }).mockResolvedValueOnce({ data: { data: { key: "brief", value: { usualTime: "06:30" } } } });
    expect(await briefService.checklistQuestions()).toEqual([]);
    expect(httpClient.get).toHaveBeenCalledWith(API_ENDPOINTS.articles.checklistQuestions);
    expect(await briefService.usualTime()).toBe("06:30");
    expect(httpClient.get).toHaveBeenLastCalledWith(API_ENDPOINTS.settings.group("brief"));
  });

  it("propagates a 409 BRIEF_CHANGED from save", async () => {
    const error = { response: { status: 409, data: { error: { code: "BRIEF_CHANGED", message: "Someone else saved" } } } };
    vi.mocked(httpClient.patch).mockRejectedValueOnce(error);
    await expect(briefService.save("b1", { version: "2026-12-01T15:00:00.000Z", items: [] })).rejects.toBe(error);
  });
});
