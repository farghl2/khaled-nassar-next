import { API_ENDPOINTS } from "@/shared/api/endpoints";
import { httpClient } from "@/shared/api/http-client";
import type { ApiResponse } from "@/shared/contracts/api-envelope";
import type { ArticleListItem } from "@/shared/contracts/articles.contract";

export type ArticleChoice = { id: string; title: string; published: ("ar" | "en")[] };

/** Headline search over the dashboard article list (spec 05 §2.12 row 11), archived left out. */
export const articlePickerService = {
  async search(q: string): Promise<ArticleChoice[]> {
    const response = await httpClient.get<ApiResponse<ArticleListItem[]>>(API_ENDPOINTS.articles.list, { params: { q, pageSize: 8 } });
    return response.data.data
      .filter((article) => !article.archivedAt)
      .map((article) => ({
        id: article.id,
        title: article.translations.find((translation) => translation.title)?.title ?? "",
        published: article.translations.filter((translation) => translation.status === "published").map((translation) => translation.language),
      }));
  },
};
