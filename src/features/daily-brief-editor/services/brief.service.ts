import { API_ENDPOINTS } from "@/shared/api/endpoints";
import { httpClient } from "@/shared/api/http-client";
import type { ApiResponse } from "@/shared/contracts/api-envelope";
import type {
  BriefArticleOptionDto,
  BriefDto,
  BriefListItemDto,
  CreateBriefRequestDto,
  PublishBriefRequestDto,
  SaveBriefRequestDto,
  ScheduleBriefRequestDto,
} from "@/shared/contracts/brief.contract";
import type { ChecklistQuestionDto } from "@/shared/contracts/public-articles.contract";
import type { BriefSettingsDto } from "@/shared/contracts/site-settings.contract";

export type BriefLanguage = "ar" | "en";
export type BriefStatus = "draft" | "scheduled" | "published";
export type BriefFilters = { language?: BriefLanguage; status?: BriefStatus; page: number; pageSize: number };
export type BriefPage = { items: BriefListItemDto[]; meta: { page: number; pageSize: number; total: number } };

type BriefResponse = ApiResponse<BriefDto>;

/** Every daily brief API call of the dashboard (spec 06 §5 "Brief", §8.1). */
export const briefService = {
  async list(filters: BriefFilters): Promise<BriefPage> {
    const params = { page: filters.page, pageSize: filters.pageSize, ...(filters.language ? { language: filters.language } : {}), ...(filters.status ? { status: filters.status } : {}) };
    const response = await httpClient.get<ApiResponse<BriefListItemDto[], BriefPage["meta"]>>(API_ENDPOINTS.briefs.list, { params });
    return { items: response.data.data, meta: response.data.meta ?? { page: filters.page, pageSize: filters.pageSize, total: response.data.data.length } };
  },

  async create(payload: CreateBriefRequestDto): Promise<BriefDto> {
    return (await httpClient.post<BriefResponse>(API_ENDPOINTS.briefs.list, payload)).data.data;
  },

  async get(id: string): Promise<BriefDto> {
    return (await httpClient.get<BriefResponse>(API_ENDPOINTS.briefs.detail(id))).data.data;
  },

  /** The item list (and later the audio) from the loaded `version`; 409 BRIEF_CHANGED when someone saved since. */
  async save(id: string, payload: SaveBriefRequestDto): Promise<BriefDto> {
    return (await httpClient.patch<BriefResponse>(API_ENDPOINTS.briefs.detail(id), payload)).data.data;
  },

  async schedule(id: string, payload: ScheduleBriefRequestDto): Promise<BriefDto> {
    return (await httpClient.post<BriefResponse>(API_ENDPOINTS.briefs.schedule(id), payload)).data.data;
  },

  async cancelSchedule(id: string): Promise<BriefDto> {
    return (await httpClient.post<BriefResponse>(API_ENDPOINTS.briefs.cancelSchedule(id))).data.data;
  },

  async publish(id: string, payload: PublishBriefRequestDto): Promise<BriefDto> {
    return (await httpClient.post<BriefResponse>(API_ENDPOINTS.briefs.publish(id), payload)).data.data;
  },

  async unpublish(id: string): Promise<BriefDto> {
    return (await httpClient.post<BriefResponse>(API_ENDPOINTS.briefs.unpublish(id))).data.data;
  },

  async remove(id: string): Promise<void> {
    await httpClient.delete(API_ENDPOINTS.briefs.detail(id));
  },

  /** "Link an article": published articles in the brief's language with what they fill in. */
  async articleOptions(language: BriefLanguage, q: string): Promise<BriefArticleOptionDto[]> {
    return (await httpClient.get<ApiResponse<BriefArticleOptionDto[]>>(API_ENDPOINTS.briefs.articleOptions, { params: { language, q } })).data.data;
  },

  /** Spec 03's checklist; the brief asks its breaking list (spec 06 §2.10). */
  async checklistQuestions(): Promise<ChecklistQuestionDto[]> {
    return (await httpClient.get<ApiResponse<ChecklistQuestionDto[]>>(API_ENDPOINTS.articles.checklistQuestions)).data.data;
  },

  /** The usual time from the "Daily brief" settings ("HH:mm", Kuwait time, spec 06 §2.11). */
  async usualTime(): Promise<string> {
    return (await httpClient.get<ApiResponse<{ value: BriefSettingsDto }>>(API_ENDPOINTS.settings.group("brief"))).data.data.value.usualTime;
  },
};
