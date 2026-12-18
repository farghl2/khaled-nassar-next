import { beforeEach, describe, expect, it, vi } from "vitest";
import { httpClient } from "@/shared/api/http-client";
import { readCount } from "../components/followers-form";
import { followerCountsService } from "../services/follower-counts.service";

vi.mock("@/shared/api/http-client", () => ({ httpClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));

describe("Service Unit Test: followerCountsService", () => {
  beforeEach(() => vi.clearAllMocks());
  const row = { id: "00000000-0000-7000-8000-000000000001", platform: "x", recordedOn: "2026-12-18", followers: 10, recordedBy: null };

  it("lists, reads, saves, corrects and deletes", async () => {
    vi.mocked(httpClient.get).mockResolvedValue({ data: { data: row } });
    expect(await followerCountsService.get(row.id)).toEqual(row);
    expect(httpClient.get).toHaveBeenLastCalledWith(`/analytics/followers/${row.id}`);
    await followerCountsService.list({ range: "90d" });
    expect(httpClient.get).toHaveBeenLastCalledWith("/analytics/followers", { params: { range: "90d" } });

    vi.mocked(httpClient.post).mockResolvedValue({ data: { data: [row] } });
    expect(await followerCountsService.save({ recordedOn: "2026-12-18", counts: { x: 10 } })).toEqual([row]);
    expect(httpClient.post).toHaveBeenCalledWith("/analytics/followers", { recordedOn: "2026-12-18", counts: { x: 10 } });

    vi.mocked(httpClient.patch).mockResolvedValue({ data: { data: { ...row, followers: 12 } } });
    expect((await followerCountsService.update(row.id, 12)).followers).toBe(12);
    expect(httpClient.patch).toHaveBeenCalledWith(`/analytics/followers/${row.id}`, { followers: 12 });

    vi.mocked(httpClient.delete).mockResolvedValue({});
    await followerCountsService.remove(row.id);
    expect(httpClient.delete).toHaveBeenCalledWith(`/analytics/followers/${row.id}`);
  });
});

describe("readCount", () => {
  it("reads empty as not counted, Arabic digits and separators, and refuses the rest", () => {
    expect(readCount("  ")).toBeNull();
    expect(readCount("١٥٠٠٠")).toBe(15_000);
    expect(readCount("15,500")).toBe(15_500);
    expect(readCount("12x")).toBe("invalid");
    expect(readCount("1.5")).toBe("invalid");
    expect(readCount("100000001")).toBe("invalid");
  });
});
