import { API_ENDPOINTS } from "@/shared/api/endpoints";
import { httpClient } from "@/shared/api/http-client";
import type { ApiResponse } from "@/shared/contracts/api-envelope";
import type {
  ArticleEditorView,
  ArticleListFilters,
  ArticleListItem,
  ArticleListMeta,
  ArticleListResult,
  CreateArticleInput,
} from "../types/articles-list.types";

/** Articles list and "New article" (A-ART-10, F-J02). */
export const articlesListService = {
  async list(filters: ArticleListFilters = {}): Promise<ArticleListResult> {
    const params: Record<string, string | number> = {};
    if (filters.q) params.q = filters.q;
    if (filters.status) params.status = filters.status;
    if (filters.language) params.language = filters.language;
    if (filters.type) params.type = filters.type;
    if (filters.storyFileId) params.storyFileId = filters.storyFileId;
    if (filters.missingTranslation) params.missingTranslation = "true";
    if (filters.page) params.page = filters.page;
    if (filters.pageSize) params.pageSize = filters.pageSize;
    const response = await httpClient.get<ApiResponse<ArticleListItem[], ArticleListMeta>>(API_ENDPOINTS.articles.list, { params });
    const meta = response.data.meta ?? { page: 1, pageSize: filters.pageSize ?? 20, total: 0, waitingForReview: 0 };
    return { items: response.data.data, meta };
  },

  async create(input: CreateArticleInput): Promise<ArticleEditorView> {
    const response = await httpClient.post<ApiResponse<ArticleEditorView>>(API_ENDPOINTS.articles.list, input);
    return response.data.data;
  },
};
