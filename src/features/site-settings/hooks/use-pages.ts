"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { queryKeys } from "@/shared/api/query-keys";
import type { CreatePageRequest, PageDto, UpdatePageRequest } from "@/shared/contracts/pages.contract";
import { reportError } from "@/shared/lib/report-error";
import { siteSettingsService } from "../services/site-settings.service";
import { settingsErrorMessage } from "./settings-error-message";

export function usePages() {
  return useQuery({ queryKey: queryKeys.pages.list(), queryFn: () => siteSettingsService.listPages(), meta: { silent: true } });
}

export function usePage(id: string) {
  return useQuery({ queryKey: queryKeys.pages.detail(id), queryFn: () => siteSettingsService.getPage(id), meta: { silent: true } });
}

export function usePageRevisions(id: string) {
  return useQuery({ queryKey: queryKeys.pages.revisions(id), queryFn: () => siteSettingsService.listPageRevisions(id), meta: { silent: true } });
}

export function useCreatePage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreatePageRequest) => siteSettingsService.createPage(body),
    meta: { silent: true },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: queryKeys.pages.all }),
  });
}

/**
 * Save, publish, unpublish, delete and restore for one page. Field errors (PAGE_INCOMPLETE,
 * PAGE_SLUG_TAKEN…) stay on the mutation for the editor to show under each field.
 */
export function usePageActions(id: string) {
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  const settle = (page: PageDto) => {
    queryClient.setQueryData(queryKeys.pages.detail(id), page);
    void queryClient.invalidateQueries({ queryKey: queryKeys.pages.list() });
    void queryClient.invalidateQueries({ queryKey: queryKeys.pages.revisions(id) });
    void queryClient.invalidateQueries({ queryKey: queryKeys.settings.all });
  };
  const options = { meta: { silent: true } } as const;
  const toastError = (error: unknown) => reportError(error, { source: "settings", message: settingsErrorMessage(t, error) });
  return {
    save: useMutation({
      ...options,
      mutationFn: (body: UpdatePageRequest) => siteSettingsService.updatePage(id, body),
      onSuccess: (page) => {
        settle(page);
        toast.success(t("settings.pages.saved"));
      },
    }),
    publish: useMutation({
      ...options,
      mutationFn: () => siteSettingsService.publishPage(id),
      onSuccess: (page) => {
        settle(page);
        toast.success(t("settings.pages.published"));
      },
    }),
    unpublish: useMutation({
      ...options,
      mutationFn: () => siteSettingsService.unpublishPage(id),
      onError: toastError,
      onSuccess: (page) => {
        settle(page);
        toast.success(t("settings.pages.unpublished"));
      },
    }),
    remove: useMutation({
      ...options,
      mutationFn: () => siteSettingsService.deletePage(id),
      onError: toastError,
      onSuccess: () => {
        void queryClient.invalidateQueries({ queryKey: queryKeys.pages.all });
        toast.success(t("settings.pages.deleted"));
      },
    }),
    restore: useMutation({
      ...options,
      mutationFn: (revisionId: string) => siteSettingsService.restorePageRevision(id, revisionId),
      onError: toastError,
      onSuccess: (page) => {
        settle(page);
        toast.success(t("settings.pages.restored"));
      },
    }),
  };
}
