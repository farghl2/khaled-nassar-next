"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { parseAsBoolean, parseAsInteger, parseAsString, useQueryStates } from "nuqs";
import { queryKeys } from "@/shared/api/query-keys";
import { useDebounce } from "@/shared/utils/debounce";
import { isArticleType } from "@/shared/vocabulary/article-types";
import { articlesListService } from "../services/articles-list.service";
import type { ArticleListFilters, ArticleStatusFilter, CreateArticleInput } from "../types/articles-list.types";

export const STATUS_FILTERS: readonly ArticleStatusFilter[] = ["published", "scheduled", "draft", "ready_for_review", "unpublished", "archived"];
const PAGE_SIZE = 20;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** List filters live in the URL (nuqs), so a filtered list can be shared and survives a reload. */
export function useArticleListFilters() {
  const [raw, setRaw] = useQueryStates(
    {
      q: parseAsString.withDefault(""),
      status: parseAsString.withDefault(""),
      language: parseAsString.withDefault(""),
      type: parseAsString.withDefault(""),
      file: parseAsString.withDefault(""),
      missing: parseAsBoolean.withDefault(false),
      page: parseAsInteger.withDefault(1),
    },
    { history: "replace" },
  );
  const q = useDebounce(raw.q, 300);
  const status = (STATUS_FILTERS as readonly string[]).includes(raw.status) ? (raw.status as ArticleStatusFilter) : undefined;
  const language = raw.language === "ar" || raw.language === "en" ? raw.language : undefined;
  const type = isArticleType(raw.type) ? raw.type : undefined;
  const filters: ArticleListFilters = {
    q: q.trim() || undefined,
    status,
    language,
    type,
    storyFileId: UUID.test(raw.file) ? raw.file : undefined,
    missingTranslation: raw.missing || undefined,
    page: Math.max(1, raw.page),
    pageSize: PAGE_SIZE,
  };
  const update = (patch: Partial<typeof raw>) => void setRaw({ ...patch, page: patch.page ?? 1 });
  const hasActiveFilters = Boolean(raw.q || status || language || type || raw.file || raw.missing);
  const clear = () => void setRaw({ q: "", status: "", language: "", type: "", file: "", missing: false, page: 1 });
  return { raw, filters, update, clear, hasActiveFilters };
}

export function useArticleList(filters: ArticleListFilters) {
  return useQuery({ queryKey: queryKeys.articles.list({ ...filters }), queryFn: () => articlesListService.list(filters) });
}

export function useCreateArticle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateArticleInput) => articlesListService.create(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.articles.all }),
  });
}
