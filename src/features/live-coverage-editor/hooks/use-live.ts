"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { queryKeys } from "@/shared/api/query-keys";
import type { EditLiveUpdateRequest, StartLiveRequest, UpdateLiveRequest } from "@/shared/contracts/live.contract";
import { apiErrorOf } from "@/shared/lib/api-error";
import { reportError } from "@/shared/lib/report-error";
import { liveService } from "../services/live.service";
import type { LiveLanguage, LiveListFilters } from "../types/live-editor.types";
import { liveErrorMessage } from "./live-error-message";

/** The console reads again every 20 seconds, so a colleague's updates show on every phone (spec 06 §8.2). */
const CONSOLE_REFRESH_MS = 20_000;

export function useLiveList(filters: LiveListFilters) {
  return useQuery({ queryKey: queryKeys.live.list(filters), queryFn: () => liveService.list(filters) });
}

export function useLiveCoverage(id: string) {
  return useQuery({ queryKey: queryKeys.live.detail(id), queryFn: () => liveService.get(id), refetchInterval: CONSOLE_REFRESH_MS });
}

/** "Start from article": silent, since staff without `viewContent` just get an empty form. */
export function useLivePrefill(articleId: string | null, language: LiveLanguage) {
  return useQuery({
    queryKey: queryKeys.live.prefill(articleId ?? "", language),
    queryFn: () => liveService.prefill(articleId ?? "", language),
    enabled: Boolean(articleId),
    meta: { silent: true },
  });
}

type SuccessKey = "liveEditor.toasts.started" | "liveEditor.toasts.saved" | "liveEditor.toasts.ended" | "liveEditor.toasts.deleted";

/** Every change reads the coverages again; codes the screen answers itself get no toast. */
function useLiveChange<Input, Output>(run: (input: Input) => Promise<Output>, successKey: SuccessKey, options: { quietCodes?: readonly string[] } = {}) {
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: run,
    meta: { silent: true },
    onError: (error) => {
      if (options.quietCodes?.includes(apiErrorOf(error).code ?? "")) return;
      reportError(error, { source: "live", message: liveErrorMessage(t, error) });
    },
    onSuccess: () => toast.success(t(successKey)),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: queryKeys.live.all }),
  });
}

export function useStartLive() {
  return useLiveChange((body: StartLiveRequest) => liveService.start(body), "liveEditor.toasts.started", { quietCodes: ["LIVE_SLUG_TAKEN"] });
}

export function useUpdateLive(id: string) {
  return useLiveChange((body: UpdateLiveRequest) => liveService.update(id, body), "liveEditor.toasts.saved");
}

export function useEndLive(id: string) {
  return useLiveChange((hideBanner: boolean) => liveService.end(id, hideBanner), "liveEditor.toasts.ended");
}

export function useEditLiveUpdate(id: string, updateId: string) {
  return useLiveChange((body: EditLiveUpdateRequest) => liveService.editUpdate(id, updateId, body), "liveEditor.toasts.saved");
}

export function useDeleteLiveUpdate(id: string) {
  return useLiveChange((updateId: string) => liveService.deleteUpdate(id, updateId), "liveEditor.toasts.deleted");
}
