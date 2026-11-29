import { beforeEach, describe, expect, it, vi } from "vitest";
import { API_ENDPOINTS } from "@/shared/api/endpoints";
import { httpClient } from "@/shared/api/http-client";
import { currentActorService } from "../services/current-actor.service";

vi.mock("@/shared/api/http-client", () => ({
  httpClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

describe("Service Unit Test: currentActorService", () => {
  beforeEach(() => vi.clearAllMocks());

  it("getMe GETs API_ENDPOINTS.auth.me and returns the actor", async () => {
    const actor = {
      id: "01950000-0000-7000-8000-000000000001",
      name: "خالد نصار",
      email: "khaled@example.com",
      role: { key: "owner", nameAr: "المالك", nameEn: "Owner" },
      isOwner: true,
      permissions: ["people"],
      dashboardLanguage: "ar",
    };
    vi.mocked(httpClient.get).mockResolvedValueOnce({ data: { data: actor } });

    const result = await currentActorService.getMe();

    expect(httpClient.get).toHaveBeenCalledWith(API_ENDPOINTS.auth.me);
    expect(result).toEqual(actor);
  });

  it("signOut POSTs to API_ENDPOINTS.auth.signOut", async () => {
    vi.mocked(httpClient.post).mockResolvedValueOnce({ status: 204 });

    await currentActorService.signOut();

    expect(httpClient.post).toHaveBeenCalledWith(API_ENDPOINTS.auth.signOut);
  });
});
