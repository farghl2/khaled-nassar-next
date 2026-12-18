import { describe, expect, it, vi } from "vitest";
import { fetchOlder, keyOnlyFrom, mergeSnapshot, pollLive, type LiveFeedUpdate } from "../lib/live-feed";

const update = (id: string, minute: number, patch: Partial<LiveFeedUpdate> = {}): LiveFeedUpdate => ({
  id,
  text: `تحديث ${id}`,
  image: null,
  isKey: false,
  postedAt: `2026-12-13T09:${String(minute).padStart(2, "0")}:00.000Z`,
  editedAt: null,
  ...patch,
});

describe("live feed rules (spec 06 §8.3)", () => {
  it("keeps new updates aside, applies edits and deletions in place", () => {
    const shown = [update("b", 2), update("a", 1)];
    const fresh = [update("c", 3), update("b", 2, { text: "معدّل", editedAt: "2026-12-13T09:05:00.000Z" })];
    const merged = mergeSnapshot(shown, [], fresh, false);
    expect(merged.shown.map((u) => [u.id, u.text])).toEqual([["b", "معدّل"]]);
    expect(merged.pending.map((u) => u.id)).toEqual(["c"]);
  });

  it("keeps older updates from See more that the fresh latest-50 doesn't cover", () => {
    const shown = [update("c", 3), update("b", 2), update("a", 1)];
    const merged = mergeSnapshot(shown, [], [update("c", 3), update("b", 2)], true);
    expect(merged.shown.map((u) => u.id)).toEqual(["c", "b", "a"]);
  });

  it("doesn't count a pending update twice, and drops a pending one that was deleted", () => {
    const merged = mergeSnapshot([update("a", 1)], [update("c", 3), update("b", 2)], [update("c", 3), update("a", 1)], false);
    expect(merged.pending.map((u) => u.id)).toEqual(["c"]);
  });

  it("reads ?key=1", () => {
    expect(keyOnlyFrom("?key=1")).toBe(true);
    expect(keyOnlyFrom("?key=0")).toBe(false);
    expect(keyOnlyFrom("")).toBe(false);
  });

  it("pollLive sends If-None-Match and treats 304 as unchanged", async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(new Response(null, { status: 304 }));
    expect(await pollLive("assembly", "ar", '"v1"', fetcher)).toEqual({ kind: "unchanged" });
    expect(fetcher).toHaveBeenCalledWith("/api/public/live/assembly?language=ar", { headers: { "If-None-Match": '"v1"' } });
  });

  it("pollLive returns a changed snapshot with its ETag, and failed for errors or no signal", async () => {
    const snapshot = { status: "live", version: "v2", pinnedSummary: "ملخص", summaryUpdatedAt: "x", updates: [update("a", 1)], hasOlder: false };
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ data: snapshot }), { status: 200, headers: { ETag: '"v2"' } }))
      .mockResolvedValueOnce(new Response("{}", { status: 404 }))
      .mockRejectedValueOnce(new TypeError("offline"));
    expect(await pollLive("assembly", "ar", null, fetcher)).toEqual({ kind: "changed", snapshot, etag: '"v2"' });
    expect(fetcher).toHaveBeenCalledWith("/api/public/live/assembly?language=ar", { headers: {} });
    expect(await pollLive("assembly", "ar", null, fetcher)).toEqual({ kind: "failed" });
    expect(await pollLive("assembly", "ar", null, fetcher)).toEqual({ kind: "failed" });
  });

  it("fetchOlder reads the older page, or null on failure", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ data: { updates: [update("a", 1)], hasOlder: true } }), { status: 200 }))
      .mockResolvedValueOnce(new Response("{}", { status: 500 }));
    expect(await fetchOlder("assembly", "en", "b", fetcher)).toEqual({ updates: [update("a", 1)], hasOlder: true });
    expect(fetcher).toHaveBeenCalledWith("/api/public/live/assembly/updates?language=en&before=b");
    expect(await fetchOlder("assembly", "en", "b", fetcher)).toBeNull();
  });
});
