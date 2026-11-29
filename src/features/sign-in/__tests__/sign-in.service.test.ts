import { beforeEach, describe, expect, it, vi } from "vitest";
import { API_ENDPOINTS } from "@/shared/api/endpoints";
import { httpClient } from "@/shared/api/http-client";
import { routeForStep, safeNextPath } from "../lib/sign-in-navigation";
import { signInService } from "../services/sign-in.service";

vi.mock("@/shared/api/http-client", () => ({
  httpClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

describe("Service Unit Test: signInService", () => {
  beforeEach(() => vi.clearAllMocks());

  it("signIn POSTs credentials and returns the next step", async () => {
    vi.mocked(httpClient.post).mockResolvedValueOnce({ data: { data: { next: "verify_two_factor" } } });

    const step = await signInService.signIn({ email: "sara@example.com", password: "secret-password" });

    expect(httpClient.post).toHaveBeenCalledWith(API_ENDPOINTS.auth.signIn, {
      email: "sara@example.com",
      password: "secret-password",
    });
    expect(step).toBe("verify_two_factor");
  });

  it("changePassword POSTs new password and returns the next step", async () => {
    vi.mocked(httpClient.post).mockResolvedValueOnce({ data: { data: { next: "setup_two_factor" } } });

    const step = await signInService.changePassword({ newPassword: "strong-new-password" });

    expect(httpClient.post).toHaveBeenCalledWith(API_ENDPOINTS.auth.password, { newPassword: "strong-new-password" });
    expect(step).toBe("setup_two_factor");
  });

  it("startTwoFactorSetup POSTs and returns QR SVG, otpauthUrl, and secret", async () => {
    const setup = { otpauthUrl: "otpauth://totp/test", qrSvg: "<svg/>", secret: "SECRET" };
    vi.mocked(httpClient.post).mockResolvedValueOnce({ data: { data: setup } });

    const result = await signInService.startTwoFactorSetup();

    expect(httpClient.post).toHaveBeenCalledWith(API_ENDPOINTS.auth.twoFactorSetup);
    expect(result).toEqual(setup);
  });

  it("confirmTwoFactorSetup POSTs code and returns backup codes", async () => {
    const backupCodes = ["ABCD-1234", "EFGH-5678"];
    vi.mocked(httpClient.post).mockResolvedValueOnce({ data: { data: { backupCodes } } });

    const result = await signInService.confirmTwoFactorSetup("123456");

    expect(httpClient.post).toHaveBeenCalledWith(API_ENDPOINTS.auth.twoFactorConfirm, { code: "123456" });
    expect(result).toEqual(backupCodes);
  });

  it("verifyTwoFactor POSTs code or backupCode and returns next step", async () => {
    vi.mocked(httpClient.post).mockResolvedValueOnce({ data: { data: { next: "done" } } });

    const result = await signInService.verifyTwoFactor({ code: "123456" });

    expect(httpClient.post).toHaveBeenCalledWith(API_ENDPOINTS.auth.twoFactorVerify, { code: "123456" });
    expect(result).toBe("done");
  });
});

describe("sign-in navigation helpers", () => {
  it("safeNextPath allows internal /dashboard paths and rejects external or sign-in URLs", () => {
    expect(safeNextPath("/dashboard/team")).toBe("/dashboard/team");
    expect(safeNextPath("https://evil.example")).toBe("/dashboard");
    expect(safeNextPath("//evil.example")).toBe("/dashboard");
    expect(safeNextPath("/dashboard/sign-in/password")).toBe("/dashboard");
    expect(safeNextPath(null)).toBe("/dashboard");
  });

  it("routeForStep maps each server step to its route and preserves safe next param", () => {
    expect(routeForStep("change_password", "/dashboard/team")).toBe("/dashboard/sign-in/password?next=%2Fdashboard%2Fteam");
    expect(routeForStep("setup_two_factor", null)).toBe("/dashboard/sign-in/two-factor-setup");
    expect(routeForStep("verify_two_factor", "/dashboard")).toBe("/dashboard/sign-in/two-factor");
    expect(routeForStep("done", "/dashboard/team")).toBe("/dashboard/team");
  });
});
