import { API_ENDPOINTS } from "@/shared/api/endpoints";
import { httpClient } from "@/shared/api/http-client";
import type { ApiResponse } from "@/shared/contracts/api-envelope";
import type { CreateReviewRequestDto, DeleteWorkResultDto, ReviewDisplayRequestDto, ReviewDto, ReviewFieldsDto, UpdateWorkRequestDto, WorkDto, WorkFieldsDto } from "@/shared/contracts/works.contract";

/** Every works and reviews call of the dashboard (spec 10 §5). */
export const worksService = {
  async list(): Promise<WorkDto[]> {
    return (await httpClient.get<ApiResponse<WorkDto[]>>(API_ENDPOINTS.works.list)).data.data;
  },
  async get(id: string): Promise<WorkDto> {
    return (await httpClient.get<ApiResponse<WorkDto>>(API_ENDPOINTS.works.detail(id))).data.data;
  },
  async create(fields: WorkFieldsDto): Promise<WorkDto> {
    return (await httpClient.post<ApiResponse<WorkDto>>(API_ENDPOINTS.works.list, fields)).data.data;
  },
  async update(id: string, change: UpdateWorkRequestDto): Promise<WorkDto> {
    return (await httpClient.patch<ApiResponse<WorkDto>>(API_ENDPOINTS.works.detail(id), change)).data.data;
  },
  async reorder(ids: string[]): Promise<void> {
    await httpClient.put(API_ENDPOINTS.works.order, { ids });
  },
  async remove(id: string): Promise<DeleteWorkResultDto> {
    return (await httpClient.delete<ApiResponse<DeleteWorkResultDto>>(API_ENDPOINTS.works.detail(id))).data.data;
  },
};

export const reviewsService = {
  async list(): Promise<ReviewDto[]> {
    return (await httpClient.get<ApiResponse<ReviewDto[]>>(API_ENDPOINTS.reviews.list)).data.data;
  },
  async get(id: string): Promise<ReviewDto> {
    return (await httpClient.get<ApiResponse<ReviewDto>>(API_ENDPOINTS.reviews.detail(id))).data.data;
  },
  async create(body: CreateReviewRequestDto): Promise<ReviewDto> {
    return (await httpClient.post<ApiResponse<ReviewDto>>(API_ENDPOINTS.reviews.list, body)).data.data;
  },
  async update(id: string, fields: ReviewFieldsDto): Promise<ReviewDto> {
    return (await httpClient.patch<ApiResponse<ReviewDto>>(API_ENDPOINTS.reviews.detail(id), { fields })).data.data;
  },
  async display(id: string, change: ReviewDisplayRequestDto): Promise<ReviewDto> {
    return (await httpClient.patch<ApiResponse<ReviewDto>>(API_ENDPOINTS.reviews.display(id), change)).data.data;
  },
  async reorder(ids: string[]): Promise<void> {
    await httpClient.put(API_ENDPOINTS.reviews.order, { ids });
  },
  async remove(id: string): Promise<void> {
    await httpClient.delete(API_ENDPOINTS.reviews.detail(id));
  },
};
