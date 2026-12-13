"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { parseAsInteger, parseAsString, useQueryStates } from "nuqs";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { queryKeys } from "@/shared/api/query-keys";
import type { BriefDto } from "@/shared/contracts/brief.contract";
import { apiErrorOf } from "@/shared/lib/api-error";
import { reportError } from "@/shared/lib/report-error";
import { briefService, type BriefFilters, type BriefLanguage, type BriefStatus } from "../services/brief.service";
import { briefErrorMessage } from "./brief-error-message";

const LANGUAGES: readonly BriefLanguage[] = ["ar", "en"];
const STATUSES: readonly BriefStatus[] = ["draft", "scheduled", "published"];

/** Language, status and page live in the URL (nuqs), so back and refresh keep them. */
export function useBriefFilters() {
  const [raw, setRaw] = useQueryStates({ language: parseAsString.withDefault(""), status: parseAsString.withDefault(""), page: parseAsInteger.withDefault(1) }, { history: "replace" });
  const language = LANGUAGES.find((value) => value === raw.language);
  const status = STATUSES.find((value) => value === raw.status);
  const filters: BriefFilters = { ...(language ? { language } : {}), ...(status ? { status } : {}), page: Math.max(raw.page, 1), pageSize: 20 };
  return {
    raw,
    filters,
    setLanguage: (next: string) => void setRaw({ language: next, page: 1 }),
    setStatus: (next: string) => void setRaw({ status: next, page: 1 }),
    setPage: (next: number) => void setRaw({ page: next }),
    clear: () => void setRaw({ language: "", status: "", page: 1 }),
    filtered: Boolean(language || status),
  };
}

export function useBriefs(filters: BriefFilters) {
  return useQuery({ queryKey: queryKeys.briefs.list(filters), queryFn: () => briefService.list(filters), placeholderData: keepPreviousData });
}

/** One brief; opening it also publishes it on the server when its time has come (spec 06 §2.7). */
export function useBrief(id: string) {
  return useQuery({ queryKey: queryKeys.briefs.detail(id), queryFn: () => briefService.get(id), enabled: Boolean(id), meta: { silent: true } });
}

/** The usual time from the "Daily brief" settings, the schedule's default (spec 06 §2.11). */
export function useBriefUsualTime() {
  return useQuery({ queryKey: queryKeys.briefs.usualTime(), queryFn: () => briefService.usualTime(), staleTime: 5 * 60_000, meta: { silent: true } });
}

/** Spec 03's checklist questions; loaded with the page so a weak signal still lets the journalist answer. */
export function useBriefChecklistQuestions() {
  return useQuery({ queryKey: queryKeys.articles.checklistQuestions(), queryFn: () => briefService.checklistQuestions(), staleTime: 60_000 });
}

export function useBriefArticleOptions(language: BriefLanguage, q: string, enabled: boolean) {
  return useQuery({ queryKey: queryKeys.briefs.articleOptions(language, q), queryFn: () => briefService.articleOptions(language, q), enabled, placeholderData: keepPreviousData });
}

function useReport() {
  const { t } = useTranslation();
  return (error: unknown) => reportError(error, { source: "brief", message: briefErrorMessage(t, error) });
}

/** The brief lists show the new status; the open brief takes the server's copy. */
function useAdoptBrief() {
  const queryClient = useQueryClient();
  return (brief: BriefDto) => {
    queryClient.setQueryData(queryKeys.briefs.detail(brief.id), brief);
    void queryClient.invalidateQueries({ queryKey: [...queryKeys.briefs.all, "list"] });
  };
}

/** "موجز اليوم": opens today's brief in the language, creating it when there is none yet. */
export function useOpenTodayBrief() {
  const router = useRouter();
  const report = useReport();
  const adopt = useAdoptBrief();
  return useMutation({
    mutationFn: (language: BriefLanguage) => briefService.create({ language }),
    meta: { silent: true },
    onSuccess: (brief) => {
      adopt(brief);
      router.push(`/dashboard/brief/${brief.id}`);
    },
    onError: (error) => {
      const { code, meta } = apiErrorOf(error);
      if (code === "BRIEF_EXISTS" && typeof meta?.id === "string") router.push(`/dashboard/brief/${meta.id}`);
      else report(error);
    },
  });
}

type ToastKey = `briefEditor.toasts.${"published" | "scheduled" | "scheduleCancelled" | "unpublished"}`;

/** Publish, schedule, cancel the schedule or unpublish: the server's brief replaces the open one. */
export function useBriefAction<TInput>(run: (input: TInput) => Promise<BriefDto>, done: ToastKey) {
  const { t } = useTranslation();
  const report = useReport();
  const adopt = useAdoptBrief();
  return useMutation({
    mutationFn: run,
    meta: { silent: true },
    onError: report,
    onSuccess: (brief) => {
      adopt(brief);
      toast.success(t(done));
    },
  });
}

export function useDeleteBrief(id: string) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { t } = useTranslation();
  const report = useReport();
  return useMutation({
    mutationFn: () => briefService.remove(id),
    meta: { silent: true },
    onError: report,
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: queryKeys.briefs.detail(id) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.briefs.all });
      toast.success(t("briefEditor.toasts.deleted"));
      router.push("/dashboard/brief");
    },
  });
}
