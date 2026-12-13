// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BriefDto } from "@/shared/contracts/brief.contract";
import { useBriefAutosave } from "../hooks/use-brief-autosave";
import { briefService } from "../services/brief.service";

vi.mock("../services/brief.service", () => ({ briefService: { save: vi.fn(), get: vi.fn() } }));

const VERSION = "2026-12-01T15:00:00.000Z";
const brief: BriefDto = {
  id: "11111111-1111-4111-8111-111111111111",
  language: "ar",
  briefDate: "2026-12-02",
  status: "draft",
  effectiveStatus: "draft",
  itemCount: 1,
  scheduledAt: null,
  publishedAt: null,
  isLate: false,
  updatedAt: VERSION,
  createdAt: VERSION,
  version: VERSION,
  audio: null,
  distribution: null,
  items: [{ position: 1, articleId: null, articleTitle: null, articleSlug: null, whatHappened: "أول", whyItMatters: "سبب", myTake: null }],
};

/** One query client per test, shared by every render of the hook. */
let client: QueryClient;
function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe("useBriefAutosave (spec 06 §8.1)", () => {
  beforeEach(() => {
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    vi.useFakeTimers();
    window.localStorage.clear();
    vi.mocked(briefService.save).mockReset();
  });
  afterEach(() => vi.useRealTimers());

  it("sends the complete items 2 seconds after the last change, with the loaded version", async () => {
    vi.mocked(briefService.save).mockResolvedValue({ ...brief, version: "2026-12-01T15:01:00.000Z" });
    const { result } = renderHook(() => useBriefAutosave(brief), { wrapper });
    expect(result.current.state).toBe("saved");

    const [first] = result.current.items;
    act(() => result.current.setItems([{ ...first!, whatHappened: "أول بعد التعديل" }, { ...first!, key: "new", whatHappened: "نص", whyItMatters: "" }]));
    expect(result.current.state).toBe("pending");
    await act(async () => void vi.advanceTimersByTime(1_900));
    expect(briefService.save).not.toHaveBeenCalled();

    await act(async () => void vi.advanceTimersByTime(200));
    expect(briefService.save).toHaveBeenCalledWith(brief.id, {
      version: VERSION,
      items: [{ articleId: null, whatHappened: "أول بعد التعديل", whyItMatters: "سبب", myTake: null }],
    });
  });

  it("stops on BRIEF_CHANGED and sends nothing more", async () => {
    vi.mocked(briefService.save).mockRejectedValue({ isAxiosError: true, response: { status: 409, data: { error: { code: "BRIEF_CHANGED", message: "changed" } } } });
    const { result } = renderHook(() => useBriefAutosave(brief), { wrapper });
    const [first] = result.current.items;

    act(() => result.current.setItems([{ ...first!, whyItMatters: "سبب آخر" }]));
    await act(async () => void vi.advanceTimersByTime(2_000));
    expect(result.current.state).toBe("changed");

    act(() => result.current.setItems([{ ...first!, whyItMatters: "سبب ثالث" }]));
    await act(async () => void vi.advanceTimersByTime(2_000));
    expect(briefService.save).toHaveBeenCalledTimes(1);
    expect(result.current.state).toBe("changed");
  });

  it("says offline when there is no answer, and keeps the change", async () => {
    vi.mocked(briefService.save).mockRejectedValue({ isAxiosError: true, message: "Network Error" });
    const { result } = renderHook(() => useBriefAutosave(brief), { wrapper });
    const [first] = result.current.items;

    act(() => result.current.setItems([{ ...first!, whatHappened: "بدون شبكة" }]));
    await act(async () => void vi.advanceTimersByTime(2_000));
    expect(result.current.state).toBe("offline");
    expect(result.current.items[0]?.whatHappened).toBe("بدون شبكة");
  });

  it("restores a draft kept on this device for the same version", () => {
    const kept = { version: VERSION, items: [{ key: "k", articleId: null, articleTitle: null, whatHappened: "محفوظ هنا", whyItMatters: "", myTake: "" }] };
    window.localStorage.setItem(`draft:brief:${brief.id}`, JSON.stringify(kept));
    const { result } = renderHook(() => useBriefAutosave(brief), { wrapper });
    expect(result.current.restored).toBe(true);
    expect(result.current.items[0]?.whatHappened).toBe("محفوظ هنا");
  });

  it("ignores a kept draft from an older version", () => {
    window.localStorage.setItem(`draft:brief:${brief.id}`, JSON.stringify({ version: "2026-11-30T10:00:00.000Z", items: [] }));
    const { result } = renderHook(() => useBriefAutosave(brief), { wrapper });
    expect(result.current.restored).toBe(false);
    expect(result.current.items).toHaveLength(1);
  });
});
