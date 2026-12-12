"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { queryKeys } from "@/shared/api/query-keys";
import type { SaveSettingsRequestDto, SettingsGroupKey, SettingsHistoryQueryDto } from "@/shared/contracts/site-settings.contract";
import { apiErrorOf } from "@/shared/lib/api-error";
import { reportError } from "@/shared/lib/report-error";
import { siteSettingsService } from "../services/site-settings.service";
import { settingsErrorMessage } from "./settings-error-message";

export function useSettingsGroups(enabled = true) {
  return useQuery({ queryKey: queryKeys.settings.list(), queryFn: () => siteSettingsService.listGroups(), enabled });
}

export function useSettingsGroup<Key extends SettingsGroupKey>(key: Key) {
  return useQuery({ queryKey: queryKeys.settings.group(key), queryFn: () => siteSettingsService.getGroup(key), meta: { silent: true } });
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
