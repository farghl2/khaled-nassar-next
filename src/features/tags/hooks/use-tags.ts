"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { parseAsInteger, parseAsString, useQueryStates } from "nuqs";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { queryKeys } from "@/shared/api/query-keys";
import { TAG_KIND_VALUES, type CreateTagRequestDto, type TagKindDto, type UpdateTagRequestDto } from "@/shared/contracts/tags.contract";
import { reportError } from "@/shared/lib/report-error";
import { useDebounce } from "@/shared/utils/debounce";
import { tagsService } from "../services/tags.service";
import { tagErrorMessage } from "./tag-error-message";

export type TagSort = "name" | "mostUsed" | "newest";
const SORTS: readonly TagSort[] = ["name", "mostUsed", "newest"];

/** Search, kind, sort and page live in the URL (nuqs), so back and refresh keep them. */
export function useTagFilters() {
  const [raw, setRaw] = useQueryStates(
    { q: parseAsString.withDefault(""), kind: parseAsString.withDefault(""), sort: parseAsString.withDefault("name"), page: parseAsInteger.withDefault(1) },
    { history: "replace" },
  );
  const q = useDebounce(raw.q, 300).trim();
  const kind = (TAG_KIND_VALUES as readonly string[]).includes(raw.kind) ? (raw.kind as TagKindDto) : undefined;
  const sort = SORTS.includes(raw.sort as TagSort) ? (raw.sort as TagSort) : "name";
  return {
    raw,
    filters: { ...(q ? { q } : {}), ...(kind ? { kind } : {}), sort, page: Math.max(raw.page, 1), pageSize: 24 },
    setSearch: (next: string) => void setRaw({ q: next, page: 1 }),
    setKind: (next?: TagKindDto) => void setRaw({ kind: next ?? "", page: 1 }),
    setSort: (next: TagSort) => void setRaw({ sort: next, page: 1 }),
    setPage: (next: number) => void setRaw({ page: next }),
    clear: () => void setRaw({ q: "", kind: "", sort: "name", page: 1 }),
  };
}

export function useTags(filters: ReturnType<typeof useTagFilters>["filters"]) {
  return useQuery({ queryKey: queryKeys.tags.list(filters), queryFn: () => tagsService.list(filters), placeholderData: keepPreviousData });
}

export function useTag(id: string) {
  return useQuery({ queryKey: queryKeys.tags.detail(id), queryFn: () => tagsService.get(id), enabled: Boolean(id), meta: { silent: true } });
}

/** Suggestions 250 ms after typing stops (spec 04 §8); 2 characters for Arabic, 1 for English. */
export function useTagSuggestions(text: string, excludeIds: readonly string[]) {
  const q = useDebounce(text.trim(), 250);
  const longEnough = /[؀-ۿ]/.test(q) ? q.length >= 2 : q.length >= 1;
  return useQuery({
    queryKey: queryKeys.tags.suggestions(q, excludeIds),
    queryFn: () => tagsService.suggest(q, excludeIds),
    enabled: longEnough,
    placeholderData: keepPreviousData,
    meta: { silent: true },
  });
}

function useReport() {
  const { t } = useTranslation();
  return (error: unknown) => reportError(error, { source: "tags", message: tagErrorMessage(t, error) });
}

/** `redirectToList`: the dashboard form goes back to the list; the picker stays where it is. */
export function useCreateTag(options: { redirectToList?: boolean; silent?: boolean } = {}) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { t } = useTranslation();
  const report = useReport();
  return useMutation({
    mutationFn: (payload: CreateTagRequestDto) => tagsService.create(payload),
    meta: { silent: true },
    onError: (error) => {
      if (!options.silent) report(error);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.tags.all });
      toast.success(t("taxonomy.tags.created"));
      if (options.redirectToList) router.push("/dashboard/tags");
    },
  });
}

export function useUpdateTag(id: string) {
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  const report = useReport();
  return useMutation({
    mutationFn: (payload: UpdateTagRequestDto) => tagsService.update(id, payload),
    meta: { silent: true },
    onError: report,
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.tags.detail(id), updated);
      void queryClient.invalidateQueries({ queryKey: queryKeys.tags.all });
      toast.success(t("taxonomy.tags.updated"));
    },
  });
}

export function useDeleteTag(id: string) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { t } = useTranslation();
  const report = useReport();
  return useMutation({
    mutationFn: () => tagsService.remove(id),
    meta: { silent: true },
    onError: report,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.tags.all });
      toast.success(t("taxonomy.tags.delete.done"));
      router.push("/dashboard/tags");
    },
  });
}

export function useMergeTags() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { t } = useTranslation();
  const report = useReport();
  return useMutation({
    mutationFn: (payload: { mergeTagId: string; keepTagId: string }) => tagsService.merge(payload),
    meta: { silent: true },
    onError: report,
    onSuccess: ({ keptTag }) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.tags.all });
      toast.success(t("taxonomy.tags.merge.done"));
      router.push(`/dashboard/tags/${keptTag.id}/edit`);
    },
  });
}
