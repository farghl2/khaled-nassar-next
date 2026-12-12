"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { queryKeys } from "@/shared/api/query-keys";
import type { SaveSettingsRequestDto, SettingsGroupKey, SettingsHistoryQueryDto } from "@/shared/contracts/site-settings.contract";
import type { AddRedirectRequestDto, RedirectsQueryDto } from "@/shared/contracts/redirects.contract";
import { apiErrorOf } from "@/shared/lib/api-error";
import { reportError } from "@/shared/lib/report-error";
import { siteSettingsService } from "../services/site-settings.service";
import { settingsErrorMessage } from "./settings-error-message";

export function useSettingsGroups(enabled = true) {
  return useQuery({ queryKey: queryKeys.settings.list(), queryFn: () => siteSettingsService.listGroups(), enabled });
}

export function useSettingsGroup<Key extends SettingsGroupKey>(key: Key, options: { enabled?: boolean } = {}) {
  return useQuery({ queryKey: queryKeys.settings.group(key), queryFn: () => siteSettingsService.getGroup(key), enabled: options.enabled ?? true, meta: { silent: true } });
}

/**
 * Saves a whole group. A stale version (someone else saved first, spec 08 §2.3) gets its own toast with
 * "Reload"; field errors stay on the mutation for the form to show under each field.
 */
export function useSaveSettingsGroup<Key extends SettingsGroupKey>(key: Key) {
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: (payload: SaveSettingsRequestDto<Key>) => siteSettingsService.saveGroup(key, payload),
    meta: { silent: true },
    onError: (error) => {
      if (apiErrorOf(error).code === "SETTINGS_CHANGED") {
        toast.error(t("settings.errors.SETTINGS_CHANGED"), {
          duration: Infinity,
          action: { label: t("settings.form.reload"), onClick: () => void queryClient.resetQueries({ queryKey: queryKeys.settings.group(key) }) },
        });
        return;
      }
      reportError(error, { source: "settings", message: settingsErrorMessage(t, error) });
    },
    onSuccess: (saved) => {
      queryClient.setQueryData(queryKeys.settings.group(key), saved);
      void queryClient.invalidateQueries({ queryKey: queryKeys.settings.list() });
      void queryClient.invalidateQueries({ queryKey: [...queryKeys.settings.all, "history"] });
      void queryClient.invalidateQueries({ queryKey: queryKeys.siteStatus() });
      toast.success(t("settings.form.saved"));
    },
  });
}

export function useSettingsHistory(query: SettingsHistoryQueryDto) {
  return useQuery({ queryKey: queryKeys.settings.history({ ...query }), queryFn: () => siteSettingsService.listHistory(query) });
}

export function useSettingsHistoryEntry(id: string | null) {
  return useQuery({
    queryKey: queryKeys.settings.historyEntry(id ?? ""),
    queryFn: () => siteSettingsService.getHistoryEntry(id ?? ""),
    enabled: Boolean(id),
    meta: { silent: true },
  });
}

/** Restores the fields an entry changed (spec 08 §2.2). Refusals (SETTINGS_RESTORE_INVALID) stay on the mutation. */
export function useRestoreSettingsChange() {
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: (id: string) => siteSettingsService.restore(id),
    meta: { silent: true },
    onError: (error) => {
      if (apiErrorOf(error).code !== "SETTINGS_RESTORE_INVALID") reportError(error, { source: "settings", message: settingsErrorMessage(t, error) });
    },
    onSuccess: (restored) => {
      queryClient.setQueryData(queryKeys.settings.group(restored.key), restored);
      void queryClient.invalidateQueries({ queryKey: queryKeys.settings.all });
      toast.success(restored.alreadyLikeThis ? t("settings.history.alreadyLikeThis") : t("settings.history.restored"));
    },
  });
}

/** For the dashboard banner: is the public site hidden from search engines? */
export function useSiteStatus() {
  return useQuery({ queryKey: queryKeys.siteStatus(), queryFn: () => siteSettingsService.siteStatus(), meta: { silent: true }, staleTime: 60_000 });
}

export function useLeadStories() {
  return useQuery({ queryKey: queryKeys.settings.leadStories(), queryFn: () => siteSettingsService.leadStories(), meta: { silent: true } });
}

/** The last "Submit again" result for the SEO screen; checked again a few seconds after a submission. */
export function useSitemapStatus() {
  return useQuery({ queryKey: queryKeys.settings.sitemapStatus(), queryFn: () => siteSettingsService.sitemapStatus(), meta: { silent: true } });
}

export function useSubmitSitemaps() {
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: () => siteSettingsService.submitSitemaps(),
    meta: { silent: true },
    onError: (error) => reportError(error, { source: "settings", message: settingsErrorMessage(t, error) }),
    onSuccess: () => {
      toast.success(t("settings.seo.sitemaps.queued"));
      // The job runs after the response; its result is usually there within seconds.
      window.setTimeout(() => void queryClient.invalidateQueries({ queryKey: queryKeys.settings.sitemapStatus() }), 5_000);
    },
  });
}

/** The last AI crawler check, for the AI crawlers screen. */
export function useAiCrawlerCheck() {
  return useQuery({ queryKey: queryKeys.settings.aiCrawlerCheck(), queryFn: () => siteSettingsService.aiCrawlerCheck(), meta: { silent: true } });
}

export function useRunAiCrawlerCheck() {
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: () => siteSettingsService.runAiCrawlerCheck(),
    meta: { silent: true },
    onError: (error) => reportError(error, { source: "settings", message: settingsErrorMessage(t, error) }),
    onSuccess: (check) => queryClient.setQueryData(queryKeys.settings.aiCrawlerCheck(), check),
  });
}

export function useGoogleConnection() {
  return useQuery({ queryKey: queryKeys.settings.google(), queryFn: () => siteSettingsService.googleConnection(), meta: { silent: true } });
}

/** Key upload, removal and the test all refresh the connection and the dashboard status. */
function useGoogleAction<Input, Output>(run: (input: Input) => Promise<Output>, options: { success?: string; onError?: (error: unknown) => boolean } = {}) {
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: run,
    meta: { silent: true },
    onError: (error) => {
      if (options.onError?.(error)) return;
      reportError(error, { source: "settings", message: settingsErrorMessage(t, error) });
    },
    onSuccess: () => {
      if (options.success) toast.success(t(options.success as "settings.google.key.saved"));
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.settings.google() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.siteStatus() });
    },
  });
}

export function useSaveGoogleKey(onError?: (error: unknown) => boolean) {
  return useGoogleAction((key: string) => siteSettingsService.saveGoogleKey(key), { success: "settings.google.key.saved", ...(onError ? { onError } : {}) });
}

export function useDeleteGoogleKey() {
  return useGoogleAction(() => siteSettingsService.deleteGoogleKey(), { success: "settings.google.key.removed" });
}

export function useTestGoogleConnection() {
  return useGoogleAction(() => siteSettingsService.testGoogleConnection());
}

export function useRedirects(query: RedirectsQueryDto) {
  return useQuery({ queryKey: queryKeys.redirects.list({ ...query }), queryFn: () => siteSettingsService.listRedirects(query), meta: { silent: true } });
}

/** Add, change and delete redirects; errors stay on the mutation so the row can show them (spec 08 §8.1). */
export function useRedirectMutations() {
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  const refresh = () => void queryClient.invalidateQueries({ queryKey: queryKeys.redirects.all });
  const options = { meta: { silent: true } } as const;
  return {
    add: useMutation({
      ...options,
      mutationFn: (body: AddRedirectRequestDto) => siteSettingsService.addRedirect(body),
      onSuccess: () => {
        refresh();
        toast.success(t("settings.redirects.added"));
      },
    }),
    update: useMutation({
      ...options,
      mutationFn: ({ id, toPath }: { id: string; toPath: string }) => siteSettingsService.updateRedirect(id, toPath),
      onSuccess: () => {
        refresh();
        toast.success(t("settings.redirects.updated"));
      },
    }),
    remove: useMutation({
      ...options,
      mutationFn: (id: string) => siteSettingsService.deleteRedirect(id),
      onError: (error) => reportError(error, { source: "settings", message: settingsErrorMessage(t, error) }),
      onSuccess: () => {
        refresh();
        toast.success(t("settings.redirects.deleted"));
      },
    }),
  };
}
