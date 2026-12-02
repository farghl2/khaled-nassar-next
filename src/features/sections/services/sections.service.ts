import { API_ENDPOINTS } from "@/shared/api/endpoints";
import { httpClient } from "@/shared/api/http-client";
import type { ApiResponse } from "@/shared/contracts/api-envelope";
import type {
  CreateSectionRequestDto,
  SectionAdminDto,
  SlugCheckDto,
  SlugCheckQueryDto,
  UpdateSectionRequestDto,
} from "@/shared/contracts/sections.contract";

export const sectionsService = {
  async list(): Promise<SectionAdminDto[]> {
    const response = await httpClient.get<ApiResponse<SectionAdminDto[]>>(API_ENDPOINTS.sections.list);
    return response.data.data;
  },

  async get(id: string): Promise<SectionAdminDto> {
    const response = await httpClient.get<ApiResponse<SectionAdminDto>>(API_ENDPOINTS.sections.detail(id));
    return response.data.data;
  },

  async create(payload: CreateSectionRequestDto): Promise<SectionAdminDto> {
    const response = await httpClient.post<ApiResponse<SectionAdminDto>>(API_ENDPOINTS.sections.list, payload);
    return response.data.data;
  },

  async update(id: string, payload: UpdateSectionRequestDto): Promise<SectionAdminDto> {
    const response = await httpClient.patch<ApiResponse<SectionAdminDto>>(API_ENDPOINTS.sections.detail(id), payload);
    return response.data.data;
  },

  async reorder(sectionIds: string[]): Promise<SectionAdminDto[]> {
    const response = await httpClient.put<ApiResponse<SectionAdminDto[]>>(API_ENDPOINTS.sections.order, { sectionIds });
    return response.data.data;
  },

  async remove(id: string): Promise<void> {
    await httpClient.delete(API_ENDPOINTS.sections.detail(id));
  },

  async moveAndDelete(id: string, toSectionId: string): Promise<{ movedArticleCount: number }> {
    const response = await httpClient.post<ApiResponse<{ movedArticleCount: number }>>(API_ENDPOINTS.sections.moveAndDelete(id), { toSectionId });
    return response.data.data;
  },

  async checkSlug(query: SlugCheckQueryDto): Promise<SlugCheckDto> {
    const response = await httpClient.get<ApiResponse<SlugCheckDto>>(API_ENDPOINTS.slugs.check, { params: query });
    return response.data.data;
  },
};
