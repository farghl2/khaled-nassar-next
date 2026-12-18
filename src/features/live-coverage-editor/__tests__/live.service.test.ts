import { beforeEach, describe, expect, it, vi } from "vitest";
import { API_ENDPOINTS } from "@/shared/api/endpoints";
import { httpClient } from "@/shared/api/http-client";
import { liveService } from "../services/live.service";

vi.mock("@/shared/api/http-client", () => ({ httpClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), put: vi.fn(), delete: vi.fn() } }));

const ID = "11111111-1111-4111-8111-111111111111";
const coverage = { id: ID, slug: "assembly-session", language: "ar", title: "جلسة مجلس الأمة", pinnedSummary: "المجلس يناقش الميزانية", status: "live", href: "/ar/live/assembly-session" };
const update = { id: "u1", clientId: "c1", text: "بدأت الجلسة", image: null, isKey: false, postedAt: "2026-12-13T09:00:00.000Z", editedAt: null };
const taken = Object.assign(new Error("Request failed"), { response: { status: 409, data: { error: { code: "LIVE_SLUG_TAKEN" }, meta: { suggestion: "assembly-session-2" } } } });

describe("Service Unit Test: liveService", () => {
  beforeEach(() => vi.clearAllMocks());

  it("list GETs coverages with only the filters that are set, and the meta", async () => {
    const meta = { page: 1, pageSize: 20, total: 1 };
    vi.mocked(httpClient.get).mockResolvedValueOnce({ data: { data: [coverage], meta } });
    expect(await liveService.list({ page: 1, pageSize: 20 })).toEqual({ items: [coverage], meta });
    expect(httpClient.get).toHaveBeenCalledWith(API_ENDPOINTS.live.list, { params: { page: 1, pageSize: 20 } });
  });

  it("start POSTs the coverage; a taken slug reaches the caller with its suggestion", async () => {
    vi.mocked(httpClient.post).mockResolvedValueOnce({ data: { data: coverage } }).mockRejectedValueOnce(taken);
    const payload = { language: "ar" as const, title: coverage.title, slug: coverage.slug, pinnedSummary: coverage.pinnedSummary };
    expect(await liveService.start(payload)).toEqual(coverage);
    expect(httpClient.post).toHaveBeenCalledWith(API_ENDPOINTS.live.list, payload);
    await expect(liveService.start(payload)).rejects.toBe(taken);
  });

  it("get reads the console, with `before` only when paging older updates", async () => {
    vi.mocked(httpClient.get).mockResolvedValue({ data: { data: { ...coverage, updates: [update], hasOlder: false } } });
    await liveService.get(ID);
    expect(httpClient.get).toHaveBeenLastCalledWith(API_ENDPOINTS.live.detail(ID), { params: {} });
    await liveService.get(ID, "u1");
    expect(httpClient.get).toHaveBeenLastCalledWith(API_ENDPOINTS.live.detail(ID), { params: { before: "u1" } });
  });

  it("update PATCHes the coverage and end POSTs whether to hide the banner", async () => {
    vi.mocked(httpClient.patch).mockResolvedValueOnce({ data: { data: coverage } });
    vi.mocked(httpClient.post).mockResolvedValueOnce({ data: { data: { ...coverage, status: "ended" } } });
    await liveService.update(ID, { pinnedSummary: "ملخص جديد للتغطية" });
    expect(httpClient.patch).toHaveBeenCalledWith(API_ENDPOINTS.live.detail(ID), { pinnedSummary: "ملخص جديد للتغطية" });
    expect((await liveService.end(ID, false)).status).toBe("ended");
    expect(httpClient.post).toHaveBeenCalledWith(API_ENDPOINTS.live.end(ID), { hideBanner: false });
  });

  it("post, editUpdate and deleteUpdate use the update paths", async () => {
    vi.mocked(httpClient.post).mockResolvedValueOnce({ data: { data: update } });
    vi.mocked(httpClient.patch).mockResolvedValueOnce({ data: { data: { ...update, isKey: true } } });
    vi.mocked(httpClient.delete).mockResolvedValueOnce({ status: 204 });
    expect(await liveService.post(ID, { clientId: "c1", text: update.text })).toEqual(update);
    expect(httpClient.post).toHaveBeenCalledWith(API_ENDPOINTS.live.updates(ID), { clientId: "c1", text: update.text });
    await liveService.editUpdate(ID, "u1", { isKey: true });
    expect(httpClient.patch).toHaveBeenCalledWith(API_ENDPOINTS.live.update(ID, "u1"), { isKey: true });
    await liveService.deleteUpdate(ID, "u1");
    expect(httpClient.delete).toHaveBeenCalledWith(API_ENDPOINTS.live.update(ID, "u1"));
  });

  it("prefill takes the title, slug and summary from the article's copy in that language", async () => {
    const copy = { title: "جلسة اليوم", subheadline: null, whatHappened: ["المجلس يناقش الميزانية"] };
    vi.mocked(httpClient.get).mockResolvedValue({ data: { data: { slug: "assembly-today", translations: [{ language: "ar", copy }] } } });
    expect(await liveService.prefill(ID, "ar")).toEqual({ language: "ar", title: "جلسة اليوم", slug: "assembly-today", pinnedSummary: "المجلس يناقش الميزانية", articleId: ID, articleTitle: "جلسة اليوم" });
    expect(await liveService.prefill(ID, "en")).toBeNull();
  });
});
