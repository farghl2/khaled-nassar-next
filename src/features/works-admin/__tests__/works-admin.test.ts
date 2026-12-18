import { beforeEach, describe, expect, it, vi } from "vitest";
import { API_ENDPOINTS } from "@/shared/api/endpoints";
import { httpClient } from "@/shared/api/http-client";
import type { WorkDto } from "@/shared/contracts/works.contract";
import { applyDisplay, moveTo, patchById } from "../lib/reorder";
import { emptyWork, workPayload, workValues } from "../lib/work-values";
import { reviewsService, worksService } from "../services/works.service";

vi.mock("@/shared/api/http-client", () => ({ httpClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), put: vi.fn(), delete: vi.fn() } }));

describe("Service Unit Test: worksService and reviewsService", () => {
  beforeEach(() => vi.clearAllMocks());

  it("calls each works path with the right method", async () => {
    vi.mocked(httpClient.get).mockResolvedValue({ data: { data: [] } });
    vi.mocked(httpClient.post).mockResolvedValue({ data: { data: { id: "w1" } } });
    vi.mocked(httpClient.patch).mockResolvedValue({ data: { data: { id: "w1" } } });
    vi.mocked(httpClient.delete).mockResolvedValue({ data: { data: { unlinkedReviews: 2 } } });
    await worksService.list();
    expect(httpClient.get).toHaveBeenCalledWith(API_ENDPOINTS.works.list);
    await worksService.get("w1");
    expect(httpClient.get).toHaveBeenCalledWith(API_ENDPOINTS.works.detail("w1"));
    await worksService.create(workPayload(emptyWork()));
    await worksService.update("w1", { flags: { isVisible: false } });
    expect(httpClient.patch).toHaveBeenCalledWith(API_ENDPOINTS.works.detail("w1"), { flags: { isVisible: false } });
    await worksService.reorder(["w2", "w1"]);
    expect(httpClient.put).toHaveBeenCalledWith(API_ENDPOINTS.works.order, { ids: ["w2", "w1"] });
    expect(await worksService.remove("w1")).toEqual({ unlinkedReviews: 2 });
  });

  it("calls each reviews path with the right method", async () => {
    vi.mocked(httpClient.get).mockResolvedValue({ data: { data: [] } });
    vi.mocked(httpClient.post).mockResolvedValue({ data: { data: { id: "r1" } } });
    vi.mocked(httpClient.patch).mockResolvedValue({ data: { data: { id: "r1" } } });
    await reviewsService.list();
    await reviewsService.get("r1");
    await reviewsService.create({ fields: { reviewerName: { ar: "منى" }, quote: { ar: "كلام جميل جدًا" }, hasPermission: true }, isVisible: true });
    await reviewsService.update("r1", { reviewerName: { ar: "منى" }, quote: { ar: "كلام جميل جدًا" }, hasPermission: true });
    expect(httpClient.patch).toHaveBeenCalledWith(API_ENDPOINTS.reviews.detail("r1"), { fields: expect.objectContaining({ hasPermission: true }) });
    await reviewsService.display("r1", { isPinned: true });
    expect(httpClient.patch).toHaveBeenLastCalledWith(API_ENDPOINTS.reviews.display("r1"), { isPinned: true });
    await reviewsService.reorder(["r1"]);
    await reviewsService.remove("r1");
    expect(httpClient.delete).toHaveBeenCalledWith(API_ENDPOINTS.reviews.detail("r1"));
  });
});

describe("list changes shown at once", () => {
  it("moves an item up, down or nowhere", () => {
    expect(moveTo(["a", "b", "c"], 2, 0)).toEqual(["c", "a", "b"]);
    expect(moveTo(["a", "b"], 0, 5)).toEqual(["a", "b"]);
  });

  it("patches one row and keeps a single pinned review", () => {
    expect(patchById([{ id: "a", isVisible: true }], "a", { isVisible: false })).toEqual([{ id: "a", isVisible: false }]);
    const reviews = [
      { id: "a", isVisible: true, isPinned: true },
      { id: "b", isVisible: true, isPinned: false },
    ];
    expect(applyDisplay(reviews, "b", { isPinned: true })).toEqual([
      { id: "a", isVisible: true, isPinned: false },
      { id: "b", isVisible: true, isPinned: true },
    ]);
    expect(applyDisplay(reviews, "a", { isVisible: false })?.[0]).toEqual({ id: "a", isVisible: false, isPinned: false });
  });
});

describe("work form values", () => {
  it("turns a work into form values and back", () => {
    const work = {
      id: "w1",
      title: { ar: "ذاكرة الملح", en: "" },
      author: { ar: "منى", en: "" },
      publisher: { ar: "", en: "" },
      genre: { ar: "", en: "" },
      note: { ar: "", en: "" },
      year: 2025,
      bookLanguage: "ar",
      pages: 320,
      kinds: ["proofreading"],
      coverMediaId: null,
      cover: null,
      coverHue: 32,
      link: null,
      isVisible: true,
      isFeatured: false,
      position: 0,
      linkedReviews: 0,
      updatedAt: "2026-12-18T10:00:00.000Z",
    } satisfies WorkDto;
    const payload = workPayload({ ...workValues(work), pages: " 320 ", link: " https://example.com " });
    expect(payload).toMatchObject({ title: { ar: "ذاكرة الملح", en: "" }, year: 2025, pages: 320, coverHue: 32, link: "https://example.com" });
    expect(workPayload(emptyWork(new Date("2026-01-01T00:00:00Z")))).toMatchObject({ year: 2026, pages: null, link: null, kinds: ["proofreading"] });
  });
});
