"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/shared/api/query-keys";
import { useDebounce } from "@/shared/utils/debounce";
import { articleEditorService } from "../services/article-editor.service";
import type { ArticleEditorView, ArticleLanguage, UpdateArticleSettingsRequest } from "../types/article-editor.types";

export function useArticle(id: string) {
  return useQuery({ queryKey: queryKeys.articles.detail(id), queryFn: () => articleEditorService.get(id) });
}

/** Shared settings save at once (spec 03 §2.4); the editor view in the cache is replaced by the answer. */
export function useUpdateSettings(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateArticleSettingsRequest) => articleEditorService.updateSettings(id, input),
    onSuccess: (view) => {
      queryClient.setQueryData<ArticleEditorView>(queryKeys.articles.detail(id), view);
      void queryClient.invalidateQueries({ queryKey: queryKeys.articles.list({}).slice(0, 2) });
    },
  });
}

export function useChangeSlug(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (slug: string) => articleEditorService.changeSlug(id, slug),
    meta: { silent: true },
    onSuccess: (view) => queryClient.setQueryData<ArticleEditorView>(queryKeys.articles.detail(id), view),
  });
}

/** Live check while typing the slug, debounced (CLAUDE.md Rule 6). */
export function useSlugCheck(slug: string, articleId: string) {
  const debounced = useDebounce(slug, 400);
  return useQuery({
    queryKey: queryKeys.articles.slugCheck(debounced, articleId),
    queryFn: () => articleEditorService.checkSlug(debounced, articleId),
    enabled: debounced.length >= 2,
    meta: { silent: true },
    retry: false,
  });
}

export function useSaveVersion(id: string, language: ArticleLanguage) {
  return useMutation({ mutationFn: (note?: string) => articleEditorService.saveVersion(id, language, note) });
}
