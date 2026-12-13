import { API_ENDPOINTS } from "@/shared/api/endpoints";
import { httpClient } from "@/shared/api/http-client";
import type { ApiResponse } from "@/shared/contracts/api-envelope";
import type {
  BreakingAlertDto,
  BreakingArticleOptionDto,
  BreakingLanguage,
  ChangeBreakingRequestDto,
  ShowBreakingRequestDto,
} from "@/shared/contracts/breaking.contract";

export type BreakingHistoryFilters = { language?: BreakingLanguage; page: number; pageSize: number };
export type BreakingHistoryPage = { items: BreakingAlertDto[]; meta: { page: number; pageSize: number; total: number } };

type AlertResponse = ApiResponse<BreakingAlertDto>;

/** Every breaking banner API call of the dashboard (spec 06 §5 "Breaking", §8.1). */
export const breakingService = {
  /** The banner on now in a language, or null. */
  async current(language: BreakingLanguage): Promise<BreakingAlertDto | null> {
    return (await httpClient.get<ApiResponse<BreakingAlertDto | null>>(API_ENDPOINTS.breaking.current, { params: { language } })).data.data;
  },

  async history(filters: BreakingHistoryFilters): Promise<BreakingHistoryPage> {
    const params = { page: filters.page, pageSize: filters.pageSize, ...(filters.language ? { language: filters.language } : {}) };
    const response = await httpClient.get<ApiResponse<BreakingAlertDto[], BreakingHistoryPage["meta"]>>(API_ENDPOINTS.breaking.list, { params });
    return { items: response.data.data, meta: response.data.meta ?? { page: filters.page, pageSize: filters.pageSize, total: response.data.data.length } };
  },

  /** "Show banner"; 409 BREAKING_ACTIVE with `meta.current` unless `replaceCurrent`. */
  async show(payload: ShowBreakingRequestDto): Promise<BreakingAlertDto> {
    return (await httpClient.post<AlertResponse>(API_ENDPOINTS.breaking.list, payload)).data.data;
  },

  async change(id: string, payload: ChangeBreakingRequestDto): Promise<BreakingAlertDto> {
    return (await httpClient.patch<AlertResponse>(API_ENDPOINTS.breaking.detail(id), payload)).data.data;
  },

  async hide(id: string): Promise<BreakingAlertDto> {
    return (await httpClient.post<AlertResponse>(API_ENDPOINTS.breaking.hide(id))).data.data;
  },

  /** Breaking articles published in the language, newest first. */
  async articleOptions(language: BreakingLanguage, q: string): Promise<BreakingArticleOptionDto[]> {
    return (await httpClient.get<ApiResponse<BreakingArticleOptionDto[]>>(API_ENDPOINTS.breaking.articleOptions, { params: { language, q } })).data.data;
  },
};
