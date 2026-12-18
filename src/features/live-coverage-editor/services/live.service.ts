import { API_ENDPOINTS } from "@/shared/api/endpoints";
import { httpClient } from "@/shared/api/http-client";
import type { ApiResponse } from "@/shared/contracts/api-envelope";
import type { ArticleEditorView } from "@/shared/contracts/articles.contract";
import type {
  EditLiveUpdateRequest,
  LiveConsoleDto,
  LiveCoverageDto,
  LiveListItemDto,
  LiveUpdateDto,
  PostLiveUpdateRequest,
  StartLiveRequest,
  UpdateLiveRequest,
} from "@/shared/contracts/live.contract";
import type { LiveLanguage, LiveListFilters, LiveListPage, LivePrefill } from "../types/live-editor.types";

type CoverageResponse = ApiResponse<LiveCoverageDto>;

/** Every live coverage API call of the dashboard (spec 06 §5 "Live", §8.1). */
export const liveService = {
  async list(filters: LiveListFilters): Promise<LiveListPage> {
    const params = { page: filters.page, pageSize: filters.pageSize, ...(filters.status ? { status: filters.status } : {}) };
    const response = await httpClient.get<ApiResponse<LiveListItemDto[], LiveListPage["meta"]>>(API_ENDPOINTS.live.list, { params });
    return { items: response.data.data, meta: response.data.meta ?? { page: filters.page, pageSize: filters.pageSize, total: response.data.data.length } };
  },

  /** "Start live coverage"; 409 LIVE_SLUG_TAKEN carries `meta.suggestion`. */
  async start(payload: StartLiveRequest): Promise<LiveCoverageDto> {
    return (await httpClient.post<CoverageResponse>(API_ENDPOINTS.live.list, payload)).data.data;
  },

  /** The console: the coverage and 50 updates, newest first; `before` pages older ones. */
  async get(id: string, before?: string): Promise<LiveConsoleDto> {
    return (await httpClient.get<ApiResponse<LiveConsoleDto>>(API_ENDPOINTS.live.detail(id), { params: before ? { before } : {} })).data.data;
  },

  async update(id: string, payload: UpdateLiveRequest): Promise<LiveCoverageDto> {
    return (await httpClient.patch<CoverageResponse>(API_ENDPOINTS.live.detail(id), payload)).data.data;
  },

  async end(id: string, hideBanner: boolean): Promise<LiveCoverageDto> {
    return (await httpClient.post<CoverageResponse>(API_ENDPOINTS.live.end(id), { hideBanner })).data.data;
  },

  /** 201 new, 200 when this `clientId` was already posted: either way the update. */
  async post(id: string, payload: PostLiveUpdateRequest): Promise<LiveUpdateDto> {
    return (await httpClient.post<ApiResponse<LiveUpdateDto>>(API_ENDPOINTS.live.updates(id), payload)).data.data;
  },

  async editUpdate(id: string, updateId: string, payload: EditLiveUpdateRequest): Promise<LiveUpdateDto> {
    return (await httpClient.patch<ApiResponse<LiveUpdateDto>>(API_ENDPOINTS.live.update(id, updateId), payload)).data.data;
  },

  async deleteUpdate(id: string, updateId: string): Promise<void> {
    await httpClient.delete(API_ENDPOINTS.live.update(id, updateId));
  },

  /** `?fromArticle=`: title, slug and summary from the article's copy in that language; null when it has none. */
  async prefill(articleId: string, language: LiveLanguage): Promise<LivePrefill | null> {
    const article = (await httpClient.get<ApiResponse<ArticleEditorView>>(API_ENDPOINTS.articles.detail(articleId))).data.data;
    const translation = article.translations.find((candidate) => candidate.language === language);
    if (!translation) return null;
    const { title, subheadline, whatHappened } = translation.copy;
    return { language, title, slug: article.slug ?? "", pinnedSummary: subheadline ?? whatHappened[0] ?? "", articleId, articleTitle: title };
  },
};
