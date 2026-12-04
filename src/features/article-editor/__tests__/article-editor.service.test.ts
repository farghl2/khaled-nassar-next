import { beforeEach, describe, expect, it, vi } from "vitest";
import { API_ENDPOINTS } from "@/shared/api/endpoints";
import { httpClient } from "@/shared/api/http-client";
import { articleEditorService } from "../services/article-editor.service";

vi.mock("@/shared/api/http-client", () => ({
  httpClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));

const ok = (data: unknown) => ({ data: { data } });

describe("Service Unit Test: articleEditorService", () => {
  beforeEach(() => vi.clearAllMocks());

  it("get GETs the article detail", async () => {
    vi.mocked(httpClient.get).mockResolvedValueOnce(ok({ id: "a-1" }));
    expect(await articleEditorService.get("a-1")).toEqual({ id: "a-1" });
    expect(httpClient.get).toHaveBeenCalledWith(API_ENDPOINTS.articles.detail("a-1"));
  });

  it("updateSettings PATCHes only the changed shared fields", async () => {
    vi.mocked(httpClient.patch).mockResolvedValueOnce(ok({ id: "a-1", type: "news" }));
    await articleEditorService.updateSettings("a-1", { type: "news" });
    expect(httpClient.patch).toHaveBeenCalledWith(API_ENDPOINTS.articles.detail("a-1"), { type: "news" });
  });

  it("saveCopy PATCHes the translation with the base version and lock token", async () => {
    vi.mocked(httpClient.patch).mockResolvedValueOnce(ok({ workingVersion: 2 }));
    const result = await articleEditorService.saveCopy("a-1", "ar", { baseVersion: 1, lockToken: "tab-token-1", title: "x" });
    expect(httpClient.patch).toHaveBeenCalledWith(API_ENDPOINTS.articles.translation("a-1", "ar"), { baseVersion: 1, lockToken: "tab-token-1", title: "x" });
    expect(result).toEqual({ workingVersion: 2 });
  });

  it("changeSlug PUTs the slug, with the confirmation only when given", async () => {
    vi.mocked(httpClient.put).mockResolvedValue(ok({ slug: "media-law" }));
    await articleEditorService.changeSlug("a-1", "media-law");
    expect(httpClient.put).toHaveBeenLastCalledWith(API_ENDPOINTS.articles.slug("a-1"), { slug: "media-law" });
    await articleEditorService.changeSlug("a-1", "media-law-2", true);
    expect(httpClient.put).toHaveBeenLastCalledWith(API_ENDPOINTS.articles.slug("a-1"), { slug: "media-law-2", confirmRedirect: true });
  });

  it("checkSlug GETs the check with the article id when known", async () => {
    vi.mocked(httpClient.get).mockResolvedValue(ok({ slug: "x", available: true }));
    await articleEditorService.checkSlug("x");
    expect(httpClient.get).toHaveBeenLastCalledWith(API_ENDPOINTS.articles.slugCheck, { params: { slug: "x" } });
    await articleEditorService.checkSlug("x", "a-1");
    expect(httpClient.get).toHaveBeenLastCalledWith(API_ENDPOINTS.articles.slugCheck, { params: { slug: "x", articleId: "a-1" } });
  });

  it("holdLock POSTs and releaseLock DELETEs the tab's token", async () => {
    vi.mocked(httpClient.post).mockResolvedValueOnce(ok({ lockedUntil: "2026-12-03T08:02:00.000Z" }));
    expect(await articleEditorService.holdLock("a-1", "en", "tab-token-1")).toEqual({ lockedUntil: "2026-12-03T08:02:00.000Z" });
    expect(httpClient.post).toHaveBeenCalledWith(API_ENDPOINTS.articles.lock("a-1", "en"), { lockToken: "tab-token-1" });
    vi.mocked(httpClient.delete).mockResolvedValueOnce({ data: undefined });
    await articleEditorService.releaseLock("a-1", "en", "tab-token-1");
    expect(httpClient.delete).toHaveBeenCalledWith(API_ENDPOINTS.articles.lock("a-1", "en"), { data: { lockToken: "tab-token-1" } });
  });

  it("saveVersion POSTs the note when there is one", async () => {
    vi.mocked(httpClient.post).mockResolvedValue(ok({ version: 1 }));
    await articleEditorService.saveVersion("a-1", "ar", "before edits");
    expect(httpClient.post).toHaveBeenLastCalledWith(API_ENDPOINTS.articles.versions("a-1", "ar"), { note: "before edits" });
    await articleEditorService.saveVersion("a-1", "ar");
    expect(httpClient.post).toHaveBeenLastCalledWith(API_ENDPOINTS.articles.versions("a-1", "ar"), {});
  });

  it("propagates errors (409 conflict, 423 opened elsewhere)", async () => {
    vi.mocked(httpClient.patch).mockRejectedValueOnce(new Error("409"));
    await expect(articleEditorService.saveCopy("a-1", "ar", { baseVersion: 0, lockToken: "tab-token-1" })).rejects.toThrow("409");
    vi.mocked(httpClient.post).mockRejectedValueOnce(new Error("423"));
    await expect(articleEditorService.holdLock("a-1", "ar", "tab-token-1")).rejects.toThrow("423");
  });

  it("publish POSTs the checklist answers and the risky confirmation", async () => {
    vi.mocked(httpClient.post).mockResolvedValueOnce(ok({ id: "a-1" }));
    const input = { checklist: [{ questionId: "q-1", answer: true }], confirmRisky: true };
    expect(await articleEditorService.publish("a-1", "ar", input)).toEqual({ id: "a-1" });
    expect(httpClient.post).toHaveBeenCalledWith(API_ENDPOINTS.articles.publish("a-1", "ar"), input);
    vi.mocked(httpClient.post).mockRejectedValueOnce(new Error("422"));
    await expect(articleEditorService.publish("a-1", "ar", { checklist: [] })).rejects.toThrow("422");
  });

  it("checklistQuestions GETs the questions", async () => {
    vi.mocked(httpClient.get).mockResolvedValueOnce(ok([{ id: "q-1" }]));
    expect(await articleEditorService.checklistQuestions()).toEqual([{ id: "q-1" }]);
    expect(httpClient.get).toHaveBeenCalledWith(API_ENDPOINTS.articles.checklistQuestions);
  });

  it("publishChanges, republish, unpublish and markUpToDate POST to their routes", async () => {
    vi.mocked(httpClient.post).mockResolvedValue(ok({ id: "a-1" }));
    await articleEditorService.publishChanges("a-1", "ar", { kind: "correction", correctionDescription: "The date was wrong" });
    expect(httpClient.post).toHaveBeenLastCalledWith(API_ENDPOINTS.articles.publishChanges("a-1", "ar"), { kind: "correction", correctionDescription: "The date was wrong" });
    await articleEditorService.republish("a-1", "en", { checklist: [] });
    expect(httpClient.post).toHaveBeenLastCalledWith(API_ENDPOINTS.articles.republish("a-1", "en"), { checklist: [] });
    await articleEditorService.unpublish("a-1", "ar", true);
    expect(httpClient.post).toHaveBeenLastCalledWith(API_ENDPOINTS.articles.unpublish("a-1", "ar"), { alsoOtherLanguage: true });
    await articleEditorService.markUpToDate("a-1", "en");
    expect(httpClient.post).toHaveBeenLastCalledWith(API_ENDPOINTS.articles.markUpToDate("a-1", "en"));
  });

  it("versions: list GETs, restore POSTs", async () => {
    vi.mocked(httpClient.get).mockResolvedValueOnce(ok([{ id: "r-1" }]));
    expect(await articleEditorService.listVersions("a-1", "ar")).toEqual([{ id: "r-1" }]);
    expect(httpClient.get).toHaveBeenCalledWith(API_ENDPOINTS.articles.versions("a-1", "ar"));
    vi.mocked(httpClient.post).mockResolvedValueOnce(ok({ id: "a-1" }));
    await articleEditorService.restoreVersion("a-1", "ar", "r-1");
    expect(httpClient.post).toHaveBeenCalledWith(API_ENDPOINTS.articles.restoreVersion("a-1", "ar", "r-1"));
  });

  it("rewordCorrection PATCHes, duplicate and archive/restore POST", async () => {
    vi.mocked(httpClient.patch).mockResolvedValueOnce(ok({ id: "c-1" }));
    await articleEditorService.rewordCorrection("a-1", "ar", "c-1", "Better wording here");
    expect(httpClient.patch).toHaveBeenCalledWith(API_ENDPOINTS.articles.correction("a-1", "ar", "c-1"), { description: "Better wording here" });
    vi.mocked(httpClient.post).mockResolvedValue(ok({ id: "a-2" }));
    await articleEditorService.duplicate("a-1");
    expect(httpClient.post).toHaveBeenLastCalledWith(API_ENDPOINTS.articles.duplicate("a-1"));
    await articleEditorService.archive("a-1", false);
    expect(httpClient.post).toHaveBeenLastCalledWith(API_ENDPOINTS.articles.archive("a-1"));
    await articleEditorService.archive("a-1", true);
    expect(httpClient.post).toHaveBeenLastCalledWith(API_ENDPOINTS.articles.restore("a-1"));
    vi.mocked(httpClient.post).mockRejectedValueOnce(new Error("403"));
    await expect(articleEditorService.archive("a-1", false)).rejects.toThrow("403");
  });

  it("addTranslation POSTs the language", async () => {
    vi.mocked(httpClient.post).mockResolvedValueOnce(ok({ id: "a-1" }));
    await articleEditorService.addTranslation("a-1", "en");
    expect(httpClient.post).toHaveBeenCalledWith(API_ENDPOINTS.articles.translations("a-1"), { language: "en" });
  });

  it("review actions, reject and schedule POST to their routes", async () => {
    vi.mocked(httpClient.post).mockResolvedValue(ok({ id: "a-1" }));
    await articleEditorService.reviewAction("a-1", "ar", "submit");
    expect(httpClient.post).toHaveBeenLastCalledWith(API_ENDPOINTS.articles.action("a-1", "ar", "submit"), {});
    await articleEditorService.reject("a-1", "ar", "Needs a source");
    expect(httpClient.post).toHaveBeenLastCalledWith(API_ENDPOINTS.articles.action("a-1", "ar", "reject"), { reason: "Needs a source" });
    const input = { publishAt: "2026-12-03T12:00:00+03:00", checklist: [] };
    await articleEditorService.schedule("a-1", "ar", input);
    expect(httpClient.post).toHaveBeenLastCalledWith(API_ENDPOINTS.articles.action("a-1", "ar", "schedule"), input);
  });

  it("preview links: create POSTs, list GETs, revoke DELETEs", async () => {
    vi.mocked(httpClient.post).mockResolvedValueOnce(ok({ id: "l-1", url: "u" }));
    expect(await articleEditorService.createPreviewLink("a-1", "ar")).toEqual({ id: "l-1", url: "u" });
    expect(httpClient.post).toHaveBeenCalledWith(API_ENDPOINTS.articles.previewLinks("a-1", "ar"));
    vi.mocked(httpClient.get).mockResolvedValueOnce(ok([]));
    await articleEditorService.listPreviewLinks("a-1", "ar");
    expect(httpClient.get).toHaveBeenCalledWith(API_ENDPOINTS.articles.previewLinks("a-1", "ar"));
    vi.mocked(httpClient.delete).mockResolvedValueOnce({ data: undefined });
    await articleEditorService.revokePreviewLink("a-1", "ar", "l-1");
    expect(httpClient.delete).toHaveBeenCalledWith(API_ENDPOINTS.articles.previewLink("a-1", "ar", "l-1"));
  });

  it("replaceChecklist PUTs the questions", async () => {
    vi.mocked(httpClient.put).mockResolvedValueOnce(ok([{ id: "q-1" }]));
    await articleEditorService.replaceChecklist([]);
    expect(httpClient.put).toHaveBeenCalledWith(API_ENDPOINTS.articles.checklistQuestions, { questions: [] });
  });

  it("shareText GETs and setCardLine PUTs", async () => {
    vi.mocked(httpClient.get).mockResolvedValueOnce(ok({ text: "t" }));
    expect(await articleEditorService.shareText("a-1", "ar")).toEqual({ text: "t" });
    expect(httpClient.get).toHaveBeenCalledWith(API_ENDPOINTS.articles.shareText("a-1", "ar"));
    vi.mocked(httpClient.put).mockResolvedValueOnce(ok({ cardLine: "x" }));
    await articleEditorService.setCardLine("a-1", "ar", "x");
    expect(httpClient.put).toHaveBeenCalledWith(API_ENDPOINTS.articles.cardLine("a-1", "ar"), { line: "x" });
  });
});
