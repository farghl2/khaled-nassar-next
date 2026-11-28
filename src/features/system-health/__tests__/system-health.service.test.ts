import { beforeEach, describe, expect, it, vi } from "vitest";
import { API_ENDPOINTS } from "@/shared/api/endpoints";
import { httpClient } from "@/shared/api/http-client";
import { systemHealthService } from "../services/system-health.service";

vi.mock("@/shared/api/http-client", () => ({
  httpClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

describe("Service Unit Test: systemHealthService", () => {
  beforeEach(() => vi.clearAllMocks());

  it("getStatus GETs API_ENDPOINTS.health and returns the report", async () => {
    const data = { status: "ok", checks: { database: "up" }, version: "1.0.0", checkedAt: "2026-11-28T09:00:00.000Z" };
    vi.mocked(httpClient.get).mockResolvedValueOnce({ data: { data } });

    const result = await systemHealthService.getStatus();

    expect(httpClient.get).toHaveBeenCalledWith(API_ENDPOINTS.health, { validateStatus: expect.any(Function) });
    expect(result).toEqual(data);
  });

  it("getStatus accepts a 503 degraded report instead of throwing", async () => {
    vi.mocked(httpClient.get).mockResolvedValueOnce({ data: { data: { status: "degraded" } } });
    await systemHealthService.getStatus();

    const options = vi.mocked(httpClient.get).mock.calls[0]?.[1] as { validateStatus: (status: number) => boolean };
    expect(options.validateStatus(503)).toBe(true);
    expect(options.validateStatus(500)).toBe(false);
  });

  it("getStatus propagates network and server errors", async () => {
    const error = { response: { status: 500 } };
    vi.mocked(httpClient.get).mockRejectedValueOnce(error);

    await expect(systemHealthService.getStatus()).rejects.toBe(error);
  });
});
