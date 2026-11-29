import { httpClient } from "@/shared/api/http-client";
import { API_ENDPOINTS } from "@/shared/api/endpoints";
import type { ApiResponse } from "@/shared/contracts/api-envelope";
import type { CurrentActorDto } from "@/shared/contracts/auth.contract";

export const currentActorService = {
  async getMe(): Promise<CurrentActorDto> {
    const response = await httpClient.get<ApiResponse<CurrentActorDto>>(API_ENDPOINTS.auth.me);
    return response.data.data;
  },

  async signOut(): Promise<void> {
    await httpClient.post(API_ENDPOINTS.auth.signOut);
  },
};
