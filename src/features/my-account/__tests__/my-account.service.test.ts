import { beforeEach, describe, expect, it, vi } from "vitest";
import { API_ENDPOINTS } from "@/shared/api/endpoints";
import { httpClient } from "@/shared/api/http-client";
import { myAccountService } from "../services/my-account.service";

vi.mock("@/shared/api/http-client", () => ({
  httpClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

describe("Service Unit Test: myAccountService", () => {
  beforeEach(() => vi.clearAllMocks());

  it("updateLanguage PATCHes API_ENDPOINTS.auth.me", async () => {
    const actor = { id: "u1", dashboardLanguage: "en" };
    vi.mocked(httpClient.patch).mockResolvedValueOnce({ data: { data: actor } });

    const res = await myAccountService.updateLanguage("en");

    expect(httpClient.patch).toHaveBeenCalledWith(API_ENDPOINTS.auth.me, { dashboardLanguage: "en" });
    expect(res).toEqual(actor);
  });

  it("listSessions, revokeSession, and revokeOtherSessions call the right endpoints", async () => {
    vi.mocked(httpClient.get).mockResolvedValueOnce({ data: { data: [] } });
    await myAccountService.listSessions();
    expect(httpClient.get).toHaveBeenCalledWith(API_ENDPOINTS.auth.sessions);

    vi.mocked(httpClient.delete).mockResolvedValueOnce({ status: 204 });
    await myAccountService.revokeSession("s-1");
    expect(httpClient.delete).toHaveBeenCalledWith(API_ENDPOINTS.auth.session("s-1"));

    vi.mocked(httpClient.post).mockResolvedValueOnce({ status: 204 });
    await myAccountService.revokeOtherSessions();
    expect(httpClient.post).toHaveBeenCalledWith(API_ENDPOINTS.auth.revokeOtherSessions);
  });

  it("regenerateBackupCodes POSTs the TOTP code and returns backupCodes", async () => {
    vi.mocked(httpClient.post).mockResolvedValueOnce({ data: { data: { backupCodes: ["A-1", "B-2"] } } });

    const codes = await myAccountService.regenerateBackupCodes("123456");

    expect(httpClient.post).toHaveBeenCalledWith(API_ENDPOINTS.auth.backupCodes, { code: "123456" });
    expect(codes).toEqual(["A-1", "B-2"]);
  });
});
