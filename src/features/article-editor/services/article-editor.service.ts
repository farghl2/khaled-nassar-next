import { API_ENDPOINTS } from "@/shared/api/endpoints";
import { httpClient } from "@/shared/api/http-client";
import type { ApiResponse } from "@/shared/contracts/api-envelope";
import type { ChecklistQuestionDto, CorrectionDto,  PublishChangesRequest, PublishRequest, RevisionDto } from "@/shared/contracts/public-articles.contract";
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

  async publishChanges(id: string, language: ArticleLanguage, input: PublishChangesRequest): Promise<ArticleEditorView> {
    const response = await httpClient.post<ApiResponse<ArticleEditorView>>(API_ENDPOINTS.articles.publishChanges(id, language), input);
    return response.data.data;
  },

  async republish(id: string, language: ArticleLanguage, input: PublishRequest): Promise<ArticleEditorView> {
    const response = await httpClient.post<ApiResponse<ArticleEditorView>>(API_ENDPOINTS.articles.republish(id, language), input);
    return response.data.data;
  },

  async unpublish(id: string, language: ArticleLanguage, alsoOtherLanguage: boolean): Promise<ArticleEditorView> {
    const response = await httpClient.post<ApiResponse<ArticleEditorView>>(API_ENDPOINTS.articles.unpublish(id, language), { alsoOtherLanguage });
    return response.data.data;
  },

  async markUpToDate(id: string, language: ArticleLanguage): Promise<ArticleEditorView> {
    const response = await httpClient.post<ApiResponse<ArticleEditorView>>(API_ENDPOINTS.articles.markUpToDate(id, language));
    return response.data.data;
  },

  async listVersions(id: string, language: ArticleLanguage): Promise<RevisionDto[]> {
    const response = await httpClient.get<ApiResponse<RevisionDto[]>>(API_ENDPOINTS.articles.versions(id, language));
    return response.data.data;
  },

  async restoreVersion(id: string, language: ArticleLanguage, revisionId: string): Promise<ArticleEditorView> {
    const response = await httpClient.post<ApiResponse<ArticleEditorView>>(API_ENDPOINTS.articles.restoreVersion(id, language, revisionId));
    return response.data.data;
  },

  async rewordCorrection(id: string, language: ArticleLanguage, correctionId: string, description: string): Promise<CorrectionDto> {
    const response = await httpClient.patch<ApiResponse<CorrectionDto>>(API_ENDPOINTS.articles.correction(id, language, correctionId), { description });
    return response.data.data;
  },

  async duplicate(id: string): Promise<ArticleEditorView> {
    const response = await httpClient.post<ApiResponse<ArticleEditorView>>(API_ENDPOINTS.articles.duplicate(id));
    return response.data.data;
  },

  async archive(id: string, restore: boolean): Promise<ArticleEditorView> {
    const response = await httpClient.post<ApiResponse<ArticleEditorView>>(restore ? API_ENDPOINTS.articles.restore(id) : API_ENDPOINTS.articles.archive(id));
    return response.data.data;
  },

  async addTranslation(id: string, language: ArticleLanguage): Promise<ArticleEditorView> {
    const response = await httpClient.post<ApiResponse<ArticleEditorView>>(API_ENDPOINTS.articles.translations(id), { language });
    return response.data.data;
  },

  async reviewAction(id: string, language: ArticleLanguage, action: "submit" | "withdraw" | "cancel-schedule"): Promise<ArticleEditorView> {
    const response = await httpClient.post<ApiResponse<ArticleEditorView>>(API_ENDPOINTS.articles.action(id, language, action), {});
    return response.data.data;
  },

  async reject(id: string, language: ArticleLanguage, reason: string): Promise<ArticleEditorView> {
    const response = await httpClient.post<ApiResponse<ArticleEditorView>>(API_ENDPOINTS.articles.action(id, language, "reject"), { reason });
    return response.data.data;
  },

  async schedule(id: string, language: ArticleLanguage, input: PublishRequest & { publishAt: string }): Promise<ArticleEditorView> {
    const response = await httpClient.post<ApiResponse<ArticleEditorView>>(API_ENDPOINTS.articles.action(id, language, "schedule"), input);
    return response.data.data;
  },

  async createPreviewLink(id: string, language: ArticleLanguage): Promise<{ id: string; url: string; expiresAt: string }> {
    const response = await httpClient.post<ApiResponse<{ id: string; url: string; expiresAt: string }>>(API_ENDPOINTS.articles.previewLinks(id, language));
    return response.data.data;
  },

  async listPreviewLinks(id: string, language: ArticleLanguage): Promise<{ id: string; expiresAt: string; createdAt: string }[]> {
    const response = await httpClient.get<ApiResponse<{ id: string; expiresAt: string; createdAt: string }[]>>(API_ENDPOINTS.articles.previewLinks(id, language));
    return response.data.data;
  },

  async revokePreviewLink(id: string, language: ArticleLanguage, linkId: string): Promise<void> {
    await httpClient.delete(API_ENDPOINTS.articles.previewLink(id, language, linkId));
  },

  async replaceChecklist(questions: ChecklistQuestionDto[]): Promise<ChecklistQuestionDto[]> {
    const response = await httpClient.put<ApiResponse<ChecklistQuestionDto[]>>(API_ENDPOINTS.articles.checklistQuestions, { questions });
    return response.data.data;
  },

  async shareText(id: string, language: ArticleLanguage): Promise<ShareText> {
    const response = await httpClient.get<ApiResponse<ShareText>>(API_ENDPOINTS.articles.shareText(id, language));
    return response.data.data;
  },

  async setCardLine(id: string, language: ArticleLanguage, line: string | null): Promise<{ cardLine: string | null }> {
    const response = await httpClient.put<ApiResponse<{ cardLine: string | null }>>(API_ENDPOINTS.articles.cardLine(id, language), { line });
    return response.data.data;
  },
};

export type ShareText = { text: string; link: string; articleUrl: string; cards: { landscape: string; portrait: string } };
