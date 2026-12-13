"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { queryKeys } from "@/shared/api/query-keys";
import type { BreakingLanguage, ChangeBreakingRequestDto, ShowBreakingRequestDto } from "@/shared/contracts/breaking.contract";
import { apiErrorOf } from "@/shared/lib/api-error";
import { reportError } from "@/shared/lib/report-error";
import { breakingService, type BreakingHistoryFilters } from "../services/breaking.service";
import { breakingErrorMessage } from "./breaking-error-message";

/** The banner screens refetch every minute, so a banner that ended while the page was open shows as ended (spec 06 §8.2). */
const REFRESH_MS = 60_000;

export function useCurrentBreaking(language: BreakingLanguage, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: queryKeys.breaking.current(language),
    queryFn: () => breakingService.current(language),
    refetchInterval: REFRESH_MS,
    enabled: options.enabled ?? true,
    // The notice in the publish dialog also asks people who may lack `breaking`: a 403 just shows no banner.
    meta: { silent: true },
  });
}

export function useBreakingHistory(filters: BreakingHistoryFilters) {
  return useQuery({ queryKey: queryKeys.breaking.history(filters), queryFn: () => breakingService.history(filters), refetchInterval: REFRESH_MS });
}

export function useBreakingArticleOptions(language: BreakingLanguage, q: string) {
  return useQuery({ queryKey: queryKeys.breaking.articleOptions(language, q), queryFn: () => breakingService.articleOptions(language, q), meta: { silent: true } });
}

/** Every change reads the banners again: the language cards and the history. */
function useBreakingChange<Input>(run: (input: Input) => Promise<unknown>, successKey: "breaking.controls.changed" | "breaking.controls.hidden" | "breaking.form.shown", options: { quietCodes?: readonly string[] } = {}) {
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: run,
    meta: { silent: true },
    onError: (error) => {
      // A code the screen answers itself (BREAKING_ACTIVE → the replace warning) needs no toast.
      if (options.quietCodes?.includes(apiErrorOf(error).code ?? "")) return;
      reportError(error, { source: "breaking", message: breakingErrorMessage(t, error) });
    },
    onSuccess: () => toast.success(t(successKey)),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: queryKeys.breaking.all }),
  });
}

export function useShowBreaking() {
  return useBreakingChange((body: ShowBreakingRequestDto) => breakingService.show(body), "breaking.form.shown", { quietCodes: ["BREAKING_ACTIVE"] });
}

export function useChangeBreaking(id: string) {
  return useBreakingChange((body: ChangeBreakingRequestDto) => breakingService.change(id, body), "breaking.controls.changed");
}

export function useHideBreaking(id: string) {
  return useBreakingChange(() => breakingService.hide(id), "breaking.controls.hidden");
}
