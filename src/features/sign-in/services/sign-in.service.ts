import { httpClient } from "@/shared/api/http-client";
import { API_ENDPOINTS } from "@/shared/api/endpoints";
import type { ApiResponse } from "@/shared/contracts/api-envelope";
import type { SignInRequestDto, SignInStepDto } from "@/shared/contracts/auth.contract";

export interface TwoFactorSetupData {
  otpauthUrl: string;
  qrSvg: string;
  secret: string;
}

export const signInService = {
  async signIn(body: SignInRequestDto): Promise<SignInStepDto> {
    const response = await httpClient.post<ApiResponse<{ next: SignInStepDto }>>(API_ENDPOINTS.auth.signIn, body);
    return response.data.data.next;
  },

  async changePassword(body: { currentPassword?: string; newPassword: string }): Promise<SignInStepDto> {
    const response = await httpClient.post<ApiResponse<{ next: SignInStepDto }>>(API_ENDPOINTS.auth.password, body);
    return response.data.data.next;
  },

  async startTwoFactorSetup(): Promise<TwoFactorSetupData> {
    const response = await httpClient.post<ApiResponse<TwoFactorSetupData>>(API_ENDPOINTS.auth.twoFactorSetup);
    return response.data.data;
  },

  async confirmTwoFactorSetup(code: string): Promise<string[]> {
    const response = await httpClient.post<ApiResponse<{ backupCodes: string[] }>>(API_ENDPOINTS.auth.twoFactorConfirm, { code });
    return response.data.data.backupCodes;
  },

  async verifyTwoFactor(body: { code?: string; backupCode?: string }): Promise<SignInStepDto> {
    const response = await httpClient.post<ApiResponse<{ next: SignInStepDto }>>(API_ENDPOINTS.auth.twoFactorVerify, body);
    return response.data.data.next;
  },
};
