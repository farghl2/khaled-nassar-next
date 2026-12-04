"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/shared/api/query-keys";
import type { PublishRequest } from "@/shared/contracts/public-articles.contract";
import { articleEditorService } from "../services/article-editor.service";
import type { ArticleEditorView, ArticleLanguage } from "../types/article-editor.types";

export function useChecklistQuestions(enabled: boolean) {
  return useQuery({ queryKey: queryKeys.articles.checklistQuestions(), queryFn: () => articleEditorService.checklistQuestions(), enabled, staleTime: 60_000 });
}

/** Publish now (F-J02); the editor view comes back with the new status. */
export function usePublish(id: string, language: ArticleLanguage) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: PublishRequest) => articleEditorService.publish(id, language, input),
    onSuccess: (view) => {
      queryClient.setQueryData<ArticleEditorView>(queryKeys.articles.detail(id), view);
      void queryClient.invalidateQueries({ queryKey: [...queryKeys.articles.all, "list"] });
    },
  });
}
