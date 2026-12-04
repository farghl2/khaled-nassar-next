import { API_ENDPOINTS } from "@/shared/api/endpoints";
import { httpClient } from "@/shared/api/http-client";
import type { ApiResponse } from "@/shared/contracts/api-envelope";
import type { StoryFileOptionDto } from "@/shared/contracts/story-files.contract";

export const storyFilePickerService = {
  /** Drafts and active files, newest first; closed files are left out (spec 05 §4 ListStoryFileOptions). */
  async options(q = ""): Promise<StoryFileOptionDto[]> {
    const response = await httpClient.get<ApiResponse<StoryFileOptionDto[]>>(API_ENDPOINTS.storyFiles.options, { params: q.trim() ? { q: q.trim() } : {} });
    return response.data.data;
  },

  /** Files by id, closed ones included (for a link or filter that already points at them). */
  async byIds(ids: readonly string[]): Promise<StoryFileOptionDto[]> {
    if (ids.length === 0) return [];
    const response = await httpClient.get<ApiResponse<StoryFileOptionDto[]>>(API_ENDPOINTS.storyFiles.options, { params: { ids: ids.join(",") } });
    return response.data.data;
  },
};
