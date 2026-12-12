import { API_ENDPOINTS } from "@/shared/api/endpoints";
import { httpClient } from "@/shared/api/http-client";
import type { ApiResponse } from "@/shared/contracts/api-envelope";
import type {
  LeadStoryDto,
  RestoredSettingsGroupDto,
  SaveSettingsRequestDto,
  SettingsGroupDto,
  SettingsGroupKey,
  SettingsGroupSummaryDto,
  SettingsHistoryEntryDetailDto,
  SettingsHistoryEntryDto,
  SettingsHistoryQueryDto,
  SiteStatusDto,
} from "@/shared/contracts/site-settings.contract";

export type HistoryPageMeta = { page: number; pageSize: number; total: number };

/** The site settings API (spec 08 §5): groups, change history and the site status banner. */
export const siteSettingsService = {
  async listGroups(): Promise<SettingsGroupSummaryDto[]> {
    const response = await httpClient.get<ApiResponse<SettingsGroupSummaryDto[]>>(API_ENDPOINTS.settings.list);
    return response.data.data;
  },

  async getGroup<Key extends SettingsGroupKey>(key: Key): Promise<SettingsGroupDto<Key>> {
    const response = await httpClient.get<ApiResponse<SettingsGroupDto<Key>>>(API_ENDPOINTS.settings.group(key));
    return response.data.data;
  },

  /** Sends the whole value with the version it was loaded at; a stale version answers 409 SETTINGS_CHANGED. */
  async saveGroup<Key extends SettingsGroupKey>(key: Key, payload: SaveSettingsRequestDto<Key>): Promise<SettingsGroupDto<Key>> {
    const response = await httpClient.put<ApiResponse<SettingsGroupDto<Key>>>(API_ENDPOINTS.settings.group(key), payload);
    return response.data.data;
  },

  async listHistory(query: SettingsHistoryQueryDto): Promise<{ items: SettingsHistoryEntryDto[]; meta: HistoryPageMeta }> {
    const response = await httpClient.get<ApiResponse<SettingsHistoryEntryDto[], HistoryPageMeta>>(API_ENDPOINTS.settings.history, { params: query });
    const { page = 1, pageSize = 30 } = query;
    return { items: response.data.data, meta: response.data.meta ?? { page, pageSize, total: response.data.data.length } };
  },

  async getHistoryEntry(id: string): Promise<SettingsHistoryEntryDetailDto> {
    const response = await httpClient.get<ApiResponse<SettingsHistoryEntryDetailDto>>(API_ENDPOINTS.settings.historyEntry(id));
    return response.data.data;
  },

  async restore(id: string): Promise<RestoredSettingsGroupDto> {
    const response = await httpClient.post<ApiResponse<RestoredSettingsGroupDto>>(API_ENDPOINTS.settings.restore(id));
    return response.data.data;
  },

  /** The lead story pinned per language, shown read-only on the Navigation screen. */
  async leadStories(): Promise<LeadStoryDto[]> {
    const response = await httpClient.get<ApiResponse<LeadStoryDto[]>>(API_ENDPOINTS.settings.leadStories);
    return response.data.data;
  },

  async siteStatus(): Promise<SiteStatusDto> {
    const response = await httpClient.get<ApiResponse<SiteStatusDto>>(API_ENDPOINTS.siteStatus);
    return response.data.data;
  },
};
