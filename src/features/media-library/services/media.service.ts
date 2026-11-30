import axios from "axios";
import { API_ENDPOINTS } from "@/shared/api/endpoints";
import { httpClient } from "@/shared/api/http-client";
import type { ApiResponse } from "@/shared/contracts/api-envelope";
import type {
  CompleteUploadInput,
  MediaDetail,
  MediaItem,
  MediaListFilters,
  MediaListResult,
  MediaPaginationMeta,
  PrivateLinkResult,
  StartUploadInput,
  StartUploadResult,
  UpdateMediaInput,
} from "../types/media.types";

export const mediaService = {
  async startUpload(input: StartUploadInput): Promise<StartUploadResult> {
    const response = await httpClient.post<ApiResponse<StartUploadResult>>(API_ENDPOINTS.media.uploads, input);
    return response.data.data;
  },

  async uploadFile(
    uploadUrl: string,
    file: Blob,
    headers: Record<string, string>,
    onProgress?: (percent: number) => void,
  ): Promise<void> {
    await axios.put(uploadUrl, file, {
      headers,
      onUploadProgress: (event) => {
        if (!onProgress) return;
        const total = event.total ?? file.size;
        if (total > 0) {
          onProgress(Math.min(100, Math.round((event.loaded / total) * 100)));
        }
      },
    });
    onProgress?.(100);
  },

  async completeUpload(uploadId: string, details: CompleteUploadInput = {}): Promise<MediaItem> {
    const response = await httpClient.post<ApiResponse<MediaItem>>(
      API_ENDPOINTS.media.uploadComplete(uploadId),
      details,
    );
    return response.data.data;
  },

  async list(filters: MediaListFilters = {}): Promise<MediaListResult> {
    const params: Record<string, string | number> = {};
    if (filters.kind) params.kind = filters.kind;
    if (filters.status) params.status = filters.status;
    if (filters.q) params.q = filters.q;
    if (filters.page) params.page = filters.page;
    if (filters.pageSize) params.pageSize = filters.pageSize;

    const response = await httpClient.get<ApiResponse<MediaItem[], MediaPaginationMeta>>(API_ENDPOINTS.media.list, {
      params,
    });
    return {
      items: response.data.data,
      meta: response.data.meta ?? { page: 1, pageSize: 24, total: response.data.data.length },
    };
  },

  async get(id: string): Promise<MediaDetail> {
    const response = await httpClient.get<ApiResponse<MediaDetail>>(API_ENDPOINTS.media.detail(id));
    return response.data.data;
  },

  async update(id: string, payload: UpdateMediaInput): Promise<MediaItem> {
    const response = await httpClient.patch<ApiResponse<MediaItem>>(API_ENDPOINTS.media.detail(id), payload);
    return response.data.data;
  },

  async remove(id: string): Promise<void> {
    await httpClient.delete(API_ENDPOINTS.media.detail(id));
  },

  async privateLink(id: string): Promise<PrivateLinkResult> {
    const response = await httpClient.get<ApiResponse<PrivateLinkResult>>(API_ENDPOINTS.media.privateLink(id));
    return response.data.data;
  },
};
