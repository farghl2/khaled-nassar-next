import { httpClient } from "@/shared/api/http-client";
import { API_ENDPOINTS } from "@/shared/api/endpoints";
import type { ApiResponse } from "@/shared/contracts/api-envelope";
import type { CurrentActorDto, MySessionDto } from "@/shared/contracts/auth.contract";

export const myAccountService = {
  async getMe(): Promise<CurrentActorDto> {
    const response = await httpClient.get<ApiResponse<CurrentActorDto>>(API_ENDPOINTS.auth.me);
    return response.data.data;
  },

  async updateLanguage(dashboardLanguage: "ar" | "en"): Promise<CurrentActorDto> {
    const response = await httpClient.patch<ApiResponse<CurrentActorDto>>(API_ENDPOINTS.auth.me, { dashboardLanguage });
    return response.data.data;
  },

  async listSessions(): Promise<MySessionDto[]> {
    const response = await httpClient.get<ApiResponse<MySessionDto[]>>(API_ENDPOINTS.auth.sessions);
    return response.data.data;
  },

  async revokeSession(sessionId: string): Promise<void> {
    await httpClient.delete(API_ENDPOINTS.auth.session(sessionId));
  },

  async revokeOtherSessions(): Promise<void> {
    await httpClient.post(API_ENDPOINTS.auth.revokeOtherSessions);
  },

  async regenerateBackupCodes(code: string): Promise<string[]> {
    const response = await httpClient.post<ApiResponse<{ backupCodes: string[] }>>(API_ENDPOINTS.auth.backupCodes, { code });
    return response.data.data.backupCodes;
  },
};
