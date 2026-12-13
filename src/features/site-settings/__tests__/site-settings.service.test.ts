import { beforeEach, describe, expect, it, vi } from "vitest";
import { API_ENDPOINTS } from "@/shared/api/endpoints";
import { httpClient } from "@/shared/api/http-client";
import { siteSettingsService } from "../services/site-settings.service";

vi.mock("@/shared/api/http-client", () => ({
  httpClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

const group = { key: "identity", value: { brandColour: "#0e6b5c" }, version: 3, updatedAt: null, updatedBy: null, media: {}, warnings: [] };

describe("Service Unit Test: siteSettingsService", () => {
  beforeEach(() => vi.clearAllMocks());

  it("lists the hub groups and gets one group by its kebab-case path", async () => {
    vi.mocked(httpClient.get).mockResolvedValueOnce({ data: { data: [{ key: "identity", summary: {}, updatedAt: null, updatedBy: null }] } });
    expect(await siteSettingsService.listGroups()).toHaveLength(1);
    expect(httpClient.get).toHaveBeenCalledWith("/settings");

    vi.mocked(httpClient.get).mockResolvedValueOnce({ data: { data: group } });
    expect(await siteSettingsService.getGroup("identity")).toEqual(group);
    expect(httpClient.get).toHaveBeenCalledWith("/settings/identity");
    expect(API_ENDPOINTS.settings.group("ai_crawlers")).toBe("/settings/ai-crawlers");
  });

  it("saves the whole value with the version it loaded", async () => {
    vi.mocked(httpClient.put).mockResolvedValueOnce({ data: { data: { ...group, version: 4 } } });
    const payload = { value: group.value as never, version: 3 };
    expect((await siteSettingsService.saveGroup("identity", payload)).version).toBe(4);
    expect(httpClient.put).toHaveBeenCalledWith("/settings/identity", payload);
  });

  it("passes on a stale version as SETTINGS_CHANGED for the form to explain", async () => {
    const stale = Object.assign(new Error("conflict"), { isAxiosError: true, response: { status: 409, data: { error: { code: "SETTINGS_CHANGED", message: "" } } } });
    vi.mocked(httpClient.put).mockRejectedValueOnce(stale);
    await expect(siteSettingsService.saveGroup("identity", { value: group.value as never, version: 2 })).rejects.toBe(stale);
  });

  it("lists history with its page meta, gets an entry and restores it", async () => {
    vi.mocked(httpClient.get).mockResolvedValueOnce({ data: { data: [{ id: "e1" }], meta: { page: 1, pageSize: 30, total: 1 } } });
    expect(await siteSettingsService.listHistory({ key: "identity", page: 1 })).toEqual({ items: [{ id: "e1" }], meta: { page: 1, pageSize: 30, total: 1 } });
    expect(httpClient.get).toHaveBeenCalledWith("/settings/history", { params: { key: "identity", page: 1 } });

    vi.mocked(httpClient.get).mockResolvedValueOnce({ data: { data: { id: "e1", before: {}, after: {} } } });
    await siteSettingsService.getHistoryEntry("e1");
    expect(httpClient.get).toHaveBeenCalledWith("/settings/history/e1");

    vi.mocked(httpClient.post).mockResolvedValueOnce({ data: { data: { ...group, alreadyLikeThis: false } } });
    expect((await siteSettingsService.restore("e1")).alreadyLikeThis).toBe(false);
    expect(httpClient.post).toHaveBeenCalledWith("/settings/history/e1/restore");
  });

  it("reads the site status for the dashboard banner", async () => {
    vi.mocked(httpClient.get).mockResolvedValueOnce({ data: { data: { hiddenFromSearch: true, reason: "not_production", googleConnection: "not_connected" } } });
    expect((await siteSettingsService.siteStatus()).reason).toBe("not_production");
    expect(httpClient.get).toHaveBeenCalledWith("/site-status");
  });

  it("gets the pinned lead stories for the Navigation and lead-story screens", async () => {
    const pin = { language: "ar", articleId: "a1", pinnedUntil: null, inEffect: true, article: { articleId: "a1", slug: "news", title: "خبر", publishedAt: "2026-12-12T09:00:00.000Z" } };
    vi.mocked(httpClient.get).mockResolvedValueOnce({ data: { data: [pin] } });
    expect(await siteSettingsService.leadStories()).toEqual([pin]);
    expect(httpClient.get).toHaveBeenCalledWith(API_ENDPOINTS.settings.leadStories);
  });

  it("pins and removes a language's lead story at its own path", async () => {
    const pin = { language: "en", articleId: "a1", pinnedUntil: "2026-12-13T15:00:00.000Z", inEffect: true, article: null };
    vi.mocked(httpClient.put).mockResolvedValueOnce({ data: { data: pin } });
    expect(await siteSettingsService.pinLeadStory("en", { articleId: "a1", pinnedUntil: "2026-12-13T15:00:00.000Z" })).toEqual(pin);
    expect(httpClient.put).toHaveBeenCalledWith("/settings/lead-stories/en", { articleId: "a1", pinnedUntil: "2026-12-13T15:00:00.000Z" });

    vi.mocked(httpClient.delete).mockResolvedValueOnce({});
    await siteSettingsService.removeLeadStoryPin("ar");
    expect(httpClient.delete).toHaveBeenCalledWith(API_ENDPOINTS.settings.leadStory("ar"));
  });

  it("searches articles to pin with the language, text and optional article id", async () => {
    const options = [{ articleId: "a1", slug: "news", title: "خبر", publishedAt: "2026-12-12T09:00:00.000Z" }];
    vi.mocked(httpClient.get).mockResolvedValueOnce({ data: { data: options } });
    expect(await siteSettingsService.leadStoryArticleOptions({ language: "ar", q: "خبر", articleId: "a1" })).toEqual(options);
    expect(httpClient.get).toHaveBeenCalledWith("/settings/lead-stories/article-options", { params: { language: "ar", q: "خبر", articleId: "a1" } });
  });

  it("propagates a refused pin (422 LEAD_STORY_DURATION_INVALID)", async () => {
    const error = { response: { status: 422, data: { error: { code: "LEAD_STORY_DURATION_INVALID", message: "Pin for 1 hour to 7 days" } } } };
    vi.mocked(httpClient.put).mockRejectedValueOnce(error);
    await expect(siteSettingsService.pinLeadStory("ar", { articleId: "a1", pinnedUntil: null })).rejects.toBe(error);
  });

  it("saves the menu, home and social groups at their own paths", async () => {
    vi.mocked(httpClient.put).mockResolvedValue({ data: { data: group } });
    await siteSettingsService.saveGroup("menu", { value: { items: [] }, version: 1 });
    await siteSettingsService.saveGroup("home", { value: { blocks: [] }, version: 1 });
    await siteSettingsService.saveGroup("social", { value: {} as never, version: 1 });
    expect(vi.mocked(httpClient.put).mock.calls.map((call) => call[0])).toEqual(["/settings/menu", "/settings/home", "/settings/social"]);
  });

  it("queues the sitemaps again and reads the last result", async () => {
    vi.mocked(httpClient.post).mockResolvedValueOnce({ data: { data: { queuedAt: "2026-12-12T10:00:00.000Z" } } });
    expect(await siteSettingsService.submitSitemaps()).toEqual({ queuedAt: "2026-12-12T10:00:00.000Z" });
    expect(httpClient.post).toHaveBeenCalledWith("/settings/seo/submit-sitemaps");
    vi.mocked(httpClient.get).mockResolvedValueOnce({ data: { data: { submittedAt: null, results: [] } } });
    expect(await siteSettingsService.sitemapStatus()).toEqual({ submittedAt: null, results: [] });
    expect(httpClient.get).toHaveBeenCalledWith("/settings/seo/sitemap-status");
  });

  it("reads the last AI crawler check and runs a new one", async () => {
    const check = { checkedAt: "2026-12-12T10:00:00.000Z", results: [{ userAgent: "OAI-SearchBot", result: "allowed", status: 200 }] };
    vi.mocked(httpClient.get).mockResolvedValueOnce({ data: { data: { checkedAt: null, results: [] } } });
    expect(await siteSettingsService.aiCrawlerCheck()).toEqual({ checkedAt: null, results: [] });
    expect(httpClient.get).toHaveBeenCalledWith("/settings/ai-crawlers/check");
    vi.mocked(httpClient.post).mockResolvedValueOnce({ data: { data: check } });
    expect(await siteSettingsService.runAiCrawlerCheck()).toEqual(check);
    expect(httpClient.post).toHaveBeenCalledWith("/settings/ai-crawlers/check");
  });

  it("saves the AI crawler policy at the kebab-case URL", async () => {
    vi.mocked(httpClient.put).mockResolvedValueOnce({ data: { data: {} } });
    await siteSettingsService.saveGroup("ai_crawlers", { value: { bots: {} as never, extraRules: [], aiAssistantReferrers: [] }, version: 0 });
    expect(httpClient.put).toHaveBeenCalledWith("/settings/ai-crawlers", expect.anything());
  });

  it("reads the Google connection, sends the key text, tests and removes the key", async () => {
    const connection = { status: "untested", key: null, lastTest: null, lastSyncAt: null };
    vi.mocked(httpClient.get).mockResolvedValueOnce({ data: { data: connection } });
    expect(await siteSettingsService.googleConnection()).toEqual(connection);
    expect(httpClient.get).toHaveBeenCalledWith("/settings/integrations/google");
    vi.mocked(httpClient.put).mockResolvedValueOnce({ data: { data: connection } });
    await siteSettingsService.saveGoogleKey('{"type":"service_account"}');
    expect(httpClient.put).toHaveBeenCalledWith("/settings/integrations/google/key", { key: '{"type":"service_account"}' });
    vi.mocked(httpClient.post).mockResolvedValueOnce({ data: { data: { passed: true } } });
    expect(await siteSettingsService.testGoogleConnection()).toEqual({ passed: true });
    expect(httpClient.post).toHaveBeenCalledWith("/settings/integrations/google/test");
    vi.mocked(httpClient.delete).mockResolvedValueOnce({});
    await siteSettingsService.deleteGoogleKey();
    expect(httpClient.delete).toHaveBeenCalledWith("/settings/integrations/google/key");
  });

  it("lists, adds, changes and deletes redirects", async () => {
    const row = { id: "r1", fromPath: "/ar/old", toPath: "/ar/new", isAutomatic: false, createdAt: "2026-12-12T10:00:00.000Z" };
    vi.mocked(httpClient.get).mockResolvedValueOnce({ data: { data: [row], meta: { page: 1, pageSize: 50, total: 1 } } });
    expect((await siteSettingsService.listRedirects({ q: "old", automatic: false })).items).toEqual([row]);
    expect(httpClient.get).toHaveBeenCalledWith("/redirects", { params: { q: "old", automatic: false } });
    vi.mocked(httpClient.post).mockResolvedValueOnce({ data: { data: row } });
    expect(await siteSettingsService.addRedirect({ fromPath: "/ar/old", toPath: "/ar/new" })).toEqual(row);
    expect(httpClient.post).toHaveBeenCalledWith("/redirects", { fromPath: "/ar/old", toPath: "/ar/new" });
    vi.mocked(httpClient.patch).mockResolvedValueOnce({ data: { data: { ...row, toPath: "/ar/x" } } });
    expect((await siteSettingsService.updateRedirect("r1", "/ar/x")).toPath).toBe("/ar/x");
    expect(httpClient.patch).toHaveBeenCalledWith("/redirects/r1", { toPath: "/ar/x" });
    vi.mocked(httpClient.delete).mockResolvedValueOnce({});
    await siteSettingsService.deleteRedirect("r1");
    expect(httpClient.delete).toHaveBeenCalledWith("/redirects/r1");
  });

  it("passes on a redirect loop for the row to explain", async () => {
    const loop = Object.assign(new Error("loop"), { isAxiosError: true, response: { status: 422, data: { error: { code: "REDIRECT_LOOP", message: "", fieldErrors: { toPath: ["loop"] } } } } });
    vi.mocked(httpClient.post).mockRejectedValueOnce(loop);
    await expect(siteSettingsService.addRedirect({ fromPath: "/ar/a", toPath: "/ar/a" })).rejects.toBe(loop);
  });

  it("lists, creates, saves, publishes, unpublishes, deletes and restores pages", async () => {
    const page = { id: "p1", status: "draft" };
    vi.mocked(httpClient.get).mockResolvedValueOnce({ data: { data: [page] } });
    expect(await siteSettingsService.listPages()).toEqual([page]);
    expect(httpClient.get).toHaveBeenCalledWith("/pages");

    vi.mocked(httpClient.post).mockResolvedValueOnce({ data: { data: page } });
    await siteSettingsService.createPage({ titleAr: "صفحة", titleEn: "Page", slug: "page" });
    expect(httpClient.post).toHaveBeenCalledWith("/pages", { titleAr: "صفحة", titleEn: "Page", slug: "page" });

    vi.mocked(httpClient.patch).mockResolvedValueOnce({ data: { data: page } });
    await siteSettingsService.updatePage("p1", { titleEn: "New" });
    expect(httpClient.patch).toHaveBeenCalledWith("/pages/p1", { titleEn: "New" });

    vi.mocked(httpClient.post).mockResolvedValueOnce({ data: { data: { ...page, status: "published" } } });
    expect((await siteSettingsService.publishPage("p1")).status).toBe("published");
    expect(httpClient.post).toHaveBeenCalledWith("/pages/p1/publish");

    vi.mocked(httpClient.post).mockResolvedValueOnce({ data: { data: page } });
    await siteSettingsService.unpublishPage("p1");
    expect(httpClient.post).toHaveBeenCalledWith("/pages/p1/unpublish");

    vi.mocked(httpClient.get).mockResolvedValueOnce({ data: { data: [{ id: "r1" }] } });
    expect(await siteSettingsService.listPageRevisions("p1")).toEqual([{ id: "r1" }]);
    expect(httpClient.get).toHaveBeenCalledWith("/pages/p1/revisions", { params: { pageSize: 50 } });

    vi.mocked(httpClient.post).mockResolvedValueOnce({ data: { data: page } });
    await siteSettingsService.restorePageRevision("p1", "r1");
    expect(httpClient.post).toHaveBeenCalledWith("/pages/p1/revisions/r1/restore");

    vi.mocked(httpClient.delete).mockResolvedValueOnce({});
    await siteSettingsService.deletePage("p1");
    expect(httpClient.delete).toHaveBeenCalledWith("/pages/p1");
  });

  it("passes on PAGE_INCOMPLETE for the editor to show under the fields", async () => {
    const incomplete = Object.assign(new Error("invalid"), { isAxiosError: true, response: { status: 422, data: { error: { code: "PAGE_INCOMPLETE", message: "", fieldErrors: { bodyEn: ["required"] } } } } });
    vi.mocked(httpClient.post).mockRejectedValueOnce(incomplete);
    await expect(siteSettingsService.publishPage("p1")).rejects.toBe(incomplete);
  });
});
