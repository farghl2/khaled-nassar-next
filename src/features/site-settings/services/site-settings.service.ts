import { API_ENDPOINTS } from "@/shared/api/endpoints";
import { httpClient } from "@/shared/api/http-client";
import type { ApiResponse } from "@/shared/contracts/api-envelope";
import type {
  AiCrawlerCheckDto,
  RestoredSettingsGroupDto,
  SaveSettingsRequestDto,
  SettingsGroupDto,
  SettingsGroupKey,
  SettingsGroupSummaryDto,
  SettingsHistoryEntryDetailDto,
  SettingsHistoryEntryDto,
  SettingsHistoryQueryDto,
  SiteStatusDto,
  SitemapSubmissionDto,
} from "@/shared/contracts/site-settings.contract";
import type { LeadStoryArticleDto, LeadStoryLanguage, LeadStoryPinDto, PinLeadStoryRequestDto } from "@/shared/contracts/lead-story.contract";
import type { GoogleConnectionDto, GoogleTestResultDto } from "@/shared/contracts/google-connection.contract";
import type { AddRedirectRequestDto, RedirectDto, RedirectsQueryDto } from "@/shared/contracts/redirects.contract";
import type { CreatePageRequest, PageDto, PageRevisionDto, PageRowDto, UpdatePageRequest } from "@/shared/contracts/pages.contract";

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

  /** The lead story pinned per language (ended pins included), for the Navigation and lead-story screens. */
  async leadStories(): Promise<LeadStoryPinDto[]> {
    const response = await httpClient.get<ApiResponse<LeadStoryPinDto[]>>(API_ENDPOINTS.settings.leadStories);
    return response.data.data;
  },

  /** Pins an article in one language; `pinnedUntil: null` until removed (spec 06 §5). */
  async pinLeadStory(language: LeadStoryLanguage, body: PinLeadStoryRequestDto): Promise<LeadStoryPinDto> {
    const response = await httpClient.put<ApiResponse<LeadStoryPinDto>>(API_ENDPOINTS.settings.leadStory(language), body);
    return response.data.data;
  },

  async removeLeadStoryPin(language: LeadStoryLanguage): Promise<void> {
    await httpClient.delete(API_ENDPOINTS.settings.leadStory(language));
  },

  /** Published articles in the language to pin, newest first; with `articleId`, only that one. */
  async leadStoryArticleOptions(params: { language: LeadStoryLanguage; q: string; articleId?: string }): Promise<LeadStoryArticleDto[]> {
    const response = await httpClient.get<ApiResponse<LeadStoryArticleDto[]>>(API_ENDPOINTS.settings.leadStoryArticleOptions, { params });
    return response.data.data;
  },

  /** "Submit again": queued on the server, answers at once (spec 08 §2.11). */
  async submitSitemaps(): Promise<{ queuedAt: string }> {
    const response = await httpClient.post<ApiResponse<{ queuedAt: string }>>(API_ENDPOINTS.settings.submitSitemaps);
    return response.data.data;
  },

  async sitemapStatus(): Promise<SitemapSubmissionDto> {
    const response = await httpClient.get<ApiResponse<SitemapSubmissionDto>>(API_ENDPOINTS.settings.sitemapStatus);
    return response.data.data;
  },

  /** The last AI crawler check; `checkedAt` null before the first. */
  async aiCrawlerCheck(): Promise<AiCrawlerCheckDto> {
    const response = await httpClient.get<ApiResponse<AiCrawlerCheckDto>>(API_ENDPOINTS.settings.aiCrawlerCheck);
    return response.data.data;
  },

  /** Fetches the Arabic home as each allowed answer bot; takes up to about 5 seconds (spec 08 §2.13). */
  async runAiCrawlerCheck(): Promise<AiCrawlerCheckDto> {
    const response = await httpClient.post<ApiResponse<AiCrawlerCheckDto>>(API_ENDPOINTS.settings.aiCrawlerCheck);
    return response.data.data;
  },

  /** The Google connection: ids, the key's email and fingerprint, last test. Never the key. */
  async googleConnection(): Promise<GoogleConnectionDto> {
    const response = await httpClient.get<ApiResponse<GoogleConnectionDto>>(API_ENDPOINTS.settings.google);
    return response.data.data;
  },

  /** Sends the key file's text; it is never kept in the browser. */
  async saveGoogleKey(key: string): Promise<GoogleConnectionDto> {
    const response = await httpClient.put<ApiResponse<GoogleConnectionDto>>(API_ENDPOINTS.settings.googleKey, { key });
    return response.data.data;
  },

  async deleteGoogleKey(): Promise<void> {
    await httpClient.delete(API_ENDPOINTS.settings.googleKey);
  },

  async testGoogleConnection(): Promise<GoogleTestResultDto> {
    const response = await httpClient.post<ApiResponse<GoogleTestResultDto>>(API_ENDPOINTS.settings.googleTest);
    return response.data.data;
  },

  async listRedirects(query: RedirectsQueryDto): Promise<{ items: RedirectDto[]; meta: HistoryPageMeta }> {
    const response = await httpClient.get<ApiResponse<RedirectDto[], HistoryPageMeta>>(API_ENDPOINTS.redirects.list, { params: query });
    const { page = 1, pageSize = 50 } = query;
    return { items: response.data.data, meta: response.data.meta ?? { page, pageSize, total: response.data.data.length } };
  },

  async addRedirect(body: AddRedirectRequestDto): Promise<RedirectDto> {
    const response = await httpClient.post<ApiResponse<RedirectDto>>(API_ENDPOINTS.redirects.list, body);
    return response.data.data;
  },

  async updateRedirect(id: string, toPath: string): Promise<RedirectDto> {
    const response = await httpClient.patch<ApiResponse<RedirectDto>>(API_ENDPOINTS.redirects.detail(id), { toPath });
    return response.data.data;
  },

  async deleteRedirect(id: string): Promise<void> {
    await httpClient.delete(API_ENDPOINTS.redirects.detail(id));
  },

  async listPages(): Promise<PageRowDto[]> {
    const response = await httpClient.get<ApiResponse<PageRowDto[]>>(API_ENDPOINTS.pages.list);
    return response.data.data;
  },

  async getPage(id: string): Promise<PageDto> {
    const response = await httpClient.get<ApiResponse<PageDto>>(API_ENDPOINTS.pages.detail(id));
    return response.data.data;
  },

  async createPage(body: CreatePageRequest): Promise<PageDto> {
    const response = await httpClient.post<ApiResponse<PageDto>>(API_ENDPOINTS.pages.list, body);
    return response.data.data;
  },

  /** The working copy only; readers keep the published copy until "Publish" (spec 08 §2.6). */
  async updatePage(id: string, body: UpdatePageRequest): Promise<PageDto> {
    const response = await httpClient.patch<ApiResponse<PageDto>>(API_ENDPOINTS.pages.detail(id), body);
    return response.data.data;
  },

  async publishPage(id: string): Promise<PageDto> {
    const response = await httpClient.post<ApiResponse<PageDto>>(API_ENDPOINTS.pages.publish(id));
    return response.data.data;
  },

  async unpublishPage(id: string): Promise<PageDto> {
    const response = await httpClient.post<ApiResponse<PageDto>>(API_ENDPOINTS.pages.unpublish(id));
    return response.data.data;
  },

  async deletePage(id: string): Promise<void> {
    await httpClient.delete(API_ENDPOINTS.pages.detail(id));
  },

  async listPageRevisions(id: string): Promise<PageRevisionDto[]> {
    const response = await httpClient.get<ApiResponse<PageRevisionDto[]>>(API_ENDPOINTS.pages.revisions(id), { params: { pageSize: 50 } });
    return response.data.data;
  },

  async restorePageRevision(id: string, revisionId: string): Promise<PageDto> {
    const response = await httpClient.post<ApiResponse<PageDto>>(API_ENDPOINTS.pages.restore(id, revisionId));
    return response.data.data;
  },

  async siteStatus(): Promise<SiteStatusDto> {
    const response = await httpClient.get<ApiResponse<SiteStatusDto>>(API_ENDPOINTS.siteStatus);
    return response.data.data;
  },
};
