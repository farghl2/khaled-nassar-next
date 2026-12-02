"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/shared/api/query-keys";
import type { ChecklistQuestionDto, PublishChangesRequest, PublishRequest } from "@/shared/contracts/public-articles.contract";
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

export const useReviewAction = (id: string, language: ArticleLanguage) =>
  useViewMutation(id, (action: "submit" | "withdraw" | "cancel-schedule") => articleEditorService.reviewAction(id, language, action));

export const useReject = (id: string, language: ArticleLanguage) => useViewMutation(id, (reason: string) => articleEditorService.reject(id, language, reason));

export const useSchedule = (id: string, language: ArticleLanguage) =>
  useViewMutation(id, (input: PublishRequest & { publishAt: string }) => articleEditorService.schedule(id, language, input));

export function usePreviewLinks(id: string, language: ArticleLanguage) {
  const queryClient = useQueryClient();
  const key = queryKeys.articles.previewLinks(id, language);
  const list = useQuery({ queryKey: key, queryFn: () => articleEditorService.listPreviewLinks(id, language) });
  const create = useMutation({ mutationFn: () => articleEditorService.createPreviewLink(id, language), onSuccess: () => queryClient.invalidateQueries({ queryKey: key }) });
  const revoke = useMutation({ mutationFn: (linkId: string) => articleEditorService.revokePreviewLink(id, language, linkId), onSuccess: () => queryClient.invalidateQueries({ queryKey: key }) });
  return { list, create, revoke };
}

export function useReplaceChecklist() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (questions: ChecklistQuestionDto[]) => articleEditorService.replaceChecklist(questions),
    onSuccess: (questions) => queryClient.setQueryData(queryKeys.articles.checklistQuestions(), questions),
  });
}

export function useShareText(id: string, language: ArticleLanguage) {
  return useQuery({ queryKey: queryKeys.articles.shareText(id, language), queryFn: () => articleEditorService.shareText(id, language) });
}

export function useSetCardLine(id: string, language: ArticleLanguage) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (line: string | null) => articleEditorService.setCardLine(id, language, line),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.articles.shareText(id, language) }),
  });
}
