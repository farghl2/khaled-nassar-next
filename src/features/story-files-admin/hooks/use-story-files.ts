"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { parseAsInteger, parseAsString, useQueryStates } from "nuqs";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { queryKeys } from "@/shared/api/query-keys";
import type { StoryFileEditorViewDto } from "@/shared/contracts/story-files.contract";
import { reportError } from "@/shared/lib/report-error";
import { useDebounce } from "@/shared/utils/debounce";
import { storyFilesService, type FileWithWarnings, type StoryFileStatusFilter } from "../services/story-files.service";
import { storyFileErrorMessage } from "./story-file-error-message";

const STATUSES: readonly StoryFileStatusFilter[] = ["active", "draft", "closed"];

/** Status, search and page live in the URL (nuqs), so back and refresh keep them. */
export function useStoryFileFilters() {
  const [raw, setRaw] = useQueryStates({ q: parseAsString.withDefault(""), status: parseAsString.withDefault(""), page: parseAsInteger.withDefault(1) }, { history: "replace" });
  const q = useDebounce(raw.q, 300).trim();
  const status = STATUSES.includes(raw.status as StoryFileStatusFilter) ? (raw.status as StoryFileStatusFilter) : undefined;
  return {
    raw,
    filters: { ...(q ? { q } : {}), ...(status ? { status } : {}), page: Math.max(raw.page, 1), pageSize: 20 },
    setSearch: (next: string) => void setRaw({ q: next, page: 1 }),
    setStatus: (next: string) => void setRaw({ status: next, page: 1 }),
    setPage: (next: number) => void setRaw({ page: next }),
    clear: () => void setRaw({ q: "", status: "", page: 1 }),
    filtered: Boolean(q || status),
  };
}

export function useStoryFiles(filters: ReturnType<typeof useStoryFileFilters>["filters"]) {
  return useQuery({ queryKey: queryKeys.storyFiles.list(filters), queryFn: () => storyFilesService.list(filters), placeholderData: keepPreviousData });
}

export function useStoryFile(id: string) {
  return useQuery({ queryKey: queryKeys.storyFiles.detail(id), queryFn: () => storyFilesService.get(id), enabled: Boolean(id), meta: { silent: true } });
}

function useReport() {
  const { t } = useTranslation();
  return (error: unknown) => reportError(error, { source: "story-files", message: storyFileErrorMessage(t, error) });
}

function useWarnings() {
  const { t } = useTranslation();
  return (warnings: readonly string[]) => {
    if (warnings.includes("MANY_ACTIVE_FILES")) toast.warning(t("storyFiles.warnings.manyActive"));
  };
}

export function useCreateStoryFile() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { t } = useTranslation();
  const report = useReport();
  const warn = useWarnings();
  return useMutation({
    mutationFn: storyFilesService.create,
    meta: { silent: true },
    onError: report,
    onSuccess: ({ file, warnings }) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.storyFiles.all });
      queryClient.setQueryData(queryKeys.storyFiles.detail(file.id), file);
      toast.success(t("storyFiles.toasts.created"));
      warn(warnings);
      router.push(`/dashboard/files/${file.id}`);
    },
  });
}

/**
 * A change to one file. The detail and the lists are refreshed after it; `done` is the toast. The
 * server returns the whole file for file-level changes, so the detail is set from it when it does.
 */
type ToastKey = `storyFiles.toasts.${"saved" | "statusChanged" | "refreshed" | "eventAdded" | "eventSaved" | "eventRemoved" | "questionAdded" | "questionSaved" | "questionRemoved"}`;

export function useFileMutation<TInput>(id: string, run: (input: TInput) => Promise<FileWithWarnings | void>, done?: ToastKey) {
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  const report = useReport();
  const warn = useWarnings();
  return useMutation({
    mutationFn: run,
    meta: { silent: true },
    onError: report,
    onSuccess: (result) => {
      if (result) {
        queryClient.setQueryData(queryKeys.storyFiles.detail(id), result.file);
        warn(result.warnings);
      }
      void queryClient.invalidateQueries({ queryKey: queryKeys.storyFiles.all });
      if (done) toast.success(t(done));
    },
  });
}

/** "Key" and "Hidden" on a timeline row change at once and roll back on error (Rule 4). */
export function useToggleEvent(id: string) {
  const queryClient = useQueryClient();
  const report = useReport();
  const key = queryKeys.storyFiles.detail(id);
  return useMutation({
    mutationFn: ({ eventId, change }: { eventId: string; change: { isKey?: boolean; isHidden?: boolean } }) => storyFilesService.updateEvent(id, eventId, change),
    meta: { silent: true },
    onMutate: async ({ eventId, change }) => {
      await queryClient.cancelQueries({ queryKey: key });
      const before = queryClient.getQueryData<StoryFileEditorViewDto>(key);
      if (before) {
        queryClient.setQueryData<StoryFileEditorViewDto>(key, { ...before, timeline: before.timeline.map((entry) => (entry.id === eventId ? { ...entry, ...change } : entry)) });
      }
      return { before };
    },
    onError: (error, _input, context) => {
      if (context?.before) queryClient.setQueryData(key, context.before);
      report(error);
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: queryKeys.storyFiles.all }),
  });
}

export function useDeleteStoryFile(id: string) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { t } = useTranslation();
  const report = useReport();
  return useMutation({
    mutationFn: () => storyFilesService.remove(id),
    meta: { silent: true },
    onError: report,
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: queryKeys.storyFiles.detail(id) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.storyFiles.all });
      toast.success(t("storyFiles.toasts.deleted"));
      router.push("/dashboard/files");
    },
  });
}
