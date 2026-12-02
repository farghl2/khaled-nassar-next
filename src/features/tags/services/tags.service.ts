import { API_ENDPOINTS } from "@/shared/api/endpoints";
import { httpClient } from "@/shared/api/http-client";
import type { ApiResponse } from "@/shared/contracts/api-envelope";
import type { SlugCheckDto, SlugCheckQueryDto } from "@/shared/contracts/sections.contract";
import type {
  CreateTagRequestDto,
  ListTagsQueryDto,
  MergeTagsRequestDto,
  TagAdminDto,
  TagSuggestionDto,
  UpdateTagRequestDto,
} from "@/shared/contracts/tags.contract";

export type TagPage = { items: TagAdminDto[]; meta: { page: number; pageSize: number; total: number } };

export const tagsService = {
  async list(query: ListTagsQueryDto): Promise<TagPage> {
    const response = await httpClient.get<ApiResponse<TagAdminDto[], TagPage["meta"]>>(API_ENDPOINTS.tags.list, { params: query });
    return { items: response.data.data, meta: response.data.meta ?? { page: 1, pageSize: response.data.data.length, total: response.data.data.length } };
  },

  async suggest(q: string, excludeIds: readonly string[] = []): Promise<TagSuggestionDto[]> {
    const params = { q, limit: 8, ...(excludeIds.length ? { excludeIds: excludeIds.join(",") } : {}) };
    const response = await httpClient.get<ApiResponse<TagSuggestionDto[]>>(API_ENDPOINTS.tags.suggestions, { params });
    return response.data.data;
  },

  async get(id: string): Promise<TagAdminDto> {
    const response = await httpClient.get<ApiResponse<TagAdminDto>>(API_ENDPOINTS.tags.detail(id));
    return response.data.data;
  },

  async create(payload: CreateTagRequestDto): Promise<TagAdminDto> {
    const response = await httpClient.post<ApiResponse<TagAdminDto>>(API_ENDPOINTS.tags.list, payload);
    return response.data.data;
  },

  async update(id: string, payload: UpdateTagRequestDto): Promise<TagAdminDto> {
    const response = await httpClient.patch<ApiResponse<TagAdminDto>>(API_ENDPOINTS.tags.detail(id), payload);
    return response.data.data;
  },

  async remove(id: string): Promise<{ removedFromArticleCount: number }> {
    const response = await httpClient.delete<ApiResponse<{ removedFromArticleCount: number }>>(API_ENDPOINTS.tags.detail(id));
    return response.data.data;
  },

  async merge(payload: MergeTagsRequestDto): Promise<{ keptTag: TagAdminDto; movedArticleCount: number }> {
    const response = await httpClient.post<ApiResponse<{ keptTag: TagAdminDto; movedArticleCount: number }>>(API_ENDPOINTS.tags.merge, payload);
    return response.data.data;
  },

  async checkSlug(query: SlugCheckQueryDto): Promise<SlugCheckDto> {
    const response = await httpClient.get<ApiResponse<SlugCheckDto>>(API_ENDPOINTS.slugs.check, { params: query });
    return response.data.data;
  },
};
