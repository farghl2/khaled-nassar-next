import { API_ENDPOINTS } from "@/shared/api/endpoints";
import { httpClient } from "@/shared/api/http-client";
import type { ApiResponse } from "@/shared/contracts/api-envelope";
import type { ArticleEditorView, QuickLanguage, QuickPublishRequest, SectionOption, ShareText } from "../types/quick-publish.types";

/** Quick publish from a phone (A-QUICK-01, F-J04). */
export const quickPublishService = {
  async sectionOptions(): Promise<SectionOption[]> {
    const response = await httpClient.get<ApiResponse<SectionOption[]>>(API_ENDPOINTS.articles.sectionOptions);
    return response.data.data;
  },

  async publish(input: QuickPublishRequest): Promise<ArticleEditorView> {
    const response = await httpClient.post<ApiResponse<ArticleEditorView>>(API_ENDPOINTS.articles.quick, input, { headers: { "Idempotency-Key": input.clientId } });
    return response.data.data;
  },

  async shareText(id: string, language: QuickLanguage): Promise<ShareText> {
    const response = await httpClient.get<ApiResponse<ShareText>>(API_ENDPOINTS.articles.shareText(id, language));
    return response.data.data;
  },
};
