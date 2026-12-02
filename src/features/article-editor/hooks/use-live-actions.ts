"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/shared/api/query-keys";
import type { PublishChangesRequest, PublishRequest } from "@/shared/contracts/public-articles.contract";
import { articleEditorService } from "../services/article-editor.service";
import type { ArticleEditorView, ArticleLanguage } from "../types/article-editor.types";

/** Every action that answers with the editor view puts it in the cache and refreshes the list. */
function useViewMutation<TInput>(id: string, run: (input: TInput) => Promise<ArticleEditorView>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: (view) => {
      queryClient.setQueryData<ArticleEditorView>(queryKeys.articles.detail(view.id), view);
      void queryClient.invalidateQueries({ queryKey: [...queryKeys.articles.all, "list"] });
      void queryClient.invalidateQueries({ queryKey: [...queryKeys.articles.all, "versions", id] });
    },
  });
}

export const usePublishChanges = (id: string, language: ArticleLanguage) =>
  useViewMutation(id, (input: PublishChangesRequest) => articleEditorService.publishChanges(id, language, input));

export const useRepublish = (id: string, language: ArticleLanguage) =>
  useViewMutation(id, (input: PublishRequest) => articleEditorService.republish(id, language, input));

export const useUnpublish = (id: string, language: ArticleLanguage) =>
  useViewMutation(id, (alsoOtherLanguage: boolean) => articleEditorService.unpublish(id, language, alsoOtherLanguage));

export const useMarkUpToDate = (id: string, language: ArticleLanguage) => useViewMutation(id, () => articleEditorService.markUpToDate(id, language));

export const useArchive = (id: string) => useViewMutation(id, (restore: boolean) => articleEditorService.archive(id, restore));

export const useDuplicate = (id: string) => useViewMutation(id, () => articleEditorService.duplicate(id));

export const useRestoreVersion = (id: string, language: ArticleLanguage) =>
  useViewMutation(id, (revisionId: string) => articleEditorService.restoreVersion(id, language, revisionId));

export function useVersions(id: string, language: ArticleLanguage) {
  return useQuery({ queryKey: queryKeys.articles.versions(id, language), queryFn: () => articleEditorService.listVersions(id, language) });
}

export function useChangePublishedSlug(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (slug: string) => articleEditorService.changeSlug(id, slug, true),
    onSuccess: (view) => queryClient.setQueryData<ArticleEditorView>(queryKeys.articles.detail(id), view),
  });
}

export const useAddTranslation = (id: string) => useViewMutation(id, (language: ArticleLanguage) => articleEditorService.addTranslation(id, language));
