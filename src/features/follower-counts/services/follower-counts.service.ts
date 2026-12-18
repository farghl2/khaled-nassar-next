import { API_ENDPOINTS } from "@/shared/api/endpoints";
import { httpClient } from "@/shared/api/http-client";
import type { ApiResponse } from "@/shared/contracts/api-envelope";
import type { FollowerCountDto, FollowerReportDto, ReportQueryDto, SaveFollowerCountsRequestDto } from "@/shared/contracts/analytics.contract";

/** A-STATS-12: follower counts typed in by hand. */
export const followerCountsService = {
  async list(query: ReportQueryDto): Promise<FollowerReportDto> {
    const response = await httpClient.get<ApiResponse<FollowerReportDto>>(API_ENDPOINTS.analytics.followers, { params: query });
    return response.data.data;
  },

  async get(id: string): Promise<FollowerCountDto> {
    const response = await httpClient.get<ApiResponse<FollowerCountDto>>(API_ENDPOINTS.analytics.follower(id));
    return response.data.data;
  },

  async save(payload: SaveFollowerCountsRequestDto): Promise<FollowerCountDto[]> {
    const response = await httpClient.post<ApiResponse<FollowerCountDto[]>>(API_ENDPOINTS.analytics.followers, payload);
    return response.data.data;
  },

  async update(id: string, followers: number): Promise<FollowerCountDto> {
    const response = await httpClient.patch<ApiResponse<FollowerCountDto>>(API_ENDPOINTS.analytics.follower(id), { followers });
    return response.data.data;
  },

  async remove(id: string): Promise<void> {
    await httpClient.delete(API_ENDPOINTS.analytics.follower(id));
  },
};
