import { API_ENDPOINTS } from "@/shared/api/endpoints";
import { httpClient } from "@/shared/api/http-client";
import type { ApiResponse } from "@/shared/contracts/api-envelope";
import type { ChecklistQuestionDto, PublishRequest } from "@/shared/contracts/public-articles.contract";
import type {
  ArticleEditorView,
  ArticleLanguage,
  RevisionSummary,
  SaveWorkingCopyRequest,
  SaveWorkingCopyResult,
  SlugCheck,
  UpdateArticleSettingsRequest,
} from "../types/article-editor.types";

/** Every call the article editor makes (spec 03 §5). */
export const articleEditorService = {
  async get(id: string): Promise<ArticleEditorView> {
    const response = await httpClient.get<ApiResponse<ArticleEditorView>>(API_ENDPOINTS.articles.detail(id));
    return response.data.data;
  },

  async updateSettings(id: string, input: UpdateArticleSettingsRequest): Promise<ArticleEditorView> {
    const response = await httpClient.patch<ApiResponse<ArticleEditorView>>(API_ENDPOINTS.articles.detail(id), input);
    return response.data.data;
  },

  async saveCopy(id: string, language: ArticleLanguage, input: SaveWorkingCopyRequest): Promise<SaveWorkingCopyResult> {
    const response = await httpClient.patch<ApiResponse<SaveWorkingCopyResult>>(API_ENDPOINTS.articles.translation(id, language), input);
    return response.data.data;
  },

  async changeSlug(id: string, slug: string, confirmRedirect?: boolean): Promise<ArticleEditorView> {
    const response = await httpClient.put<ApiResponse<ArticleEditorView>>(API_ENDPOINTS.articles.slug(id), {
      slug,
      ...(confirmRedirect ? { confirmRedirect } : {}),
    });
    return response.data.data;
  },

  async checkSlug(slug: string, articleId?: string): Promise<SlugCheck> {
    const response = await httpClient.get<ApiResponse<SlugCheck>>(API_ENDPOINTS.articles.slugCheck, {
      params: { slug, ...(articleId ? { articleId } : {}) },
    });
    return response.data.data;
  },

  async holdLock(id: string, language: ArticleLanguage, lockToken: string): Promise<{ lockedUntil: string }> {
    const response = await httpClient.post<ApiResponse<{ lockedUntil: string }>>(API_ENDPOINTS.articles.lock(id, language), { lockToken });
    return response.data.data;
  },

  async releaseLock(id: string, language: ArticleLanguage, lockToken: string): Promise<void> {
    await httpClient.delete(API_ENDPOINTS.articles.lock(id, language), { data: { lockToken } });
  },

  async saveVersion(id: string, language: ArticleLanguage, note?: string): Promise<RevisionSummary> {
    const response = await httpClient.post<ApiResponse<RevisionSummary>>(API_ENDPOINTS.articles.versions(id, language), note ? { note } : {});
    return response.data.data;
  },

  async publish(id: string, language: ArticleLanguage, input: PublishRequest): Promise<ArticleEditorView> {
    const response = await httpClient.post<ApiResponse<ArticleEditorView>>(API_ENDPOINTS.articles.publish(id, language), input);
    return response.data.data;
  },

  async checklistQuestions(): Promise<ChecklistQuestionDto[]> {
    const response = await httpClient.get<ApiResponse<ChecklistQuestionDto[]>>(API_ENDPOINTS.articles.checklistQuestions);
    return response.data.data;
  },
};
