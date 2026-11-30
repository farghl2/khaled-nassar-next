"use client";

import { useQuery } from "@tanstack/react-query";
import { parseAsInteger, parseAsString, useQueryStates } from "nuqs";
import { queryKeys } from "@/shared/api/query-keys";
import { useDebounce } from "@/shared/utils/debounce";
import { mediaService } from "../services/media.service";
import type { MediaKind, MediaListFilters, MediaStatus } from "../types/media.types";

const VALID_KINDS = new Set<MediaKind>(["image", "audio", "document"]);
const VALID_STATUSES = new Set<MediaStatus>(["processing", "ready", "failed"]);

export function useMediaUrlFilters() {
  const [raw, setRaw] = useQueryStates(
    {
      kind: parseAsString.withDefault(""),
      status: parseAsString.withDefault(""),
      q: parseAsString.withDefault(""),
      page: parseAsInteger.withDefault(1),
    },
    { history: "replace" },
  );

  const debouncedQ = useDebounce(raw.q, 300);

  const kind = VALID_KINDS.has(raw.kind as MediaKind) ? (raw.kind as MediaKind) : undefined;
  const status = VALID_STATUSES.has(raw.status as MediaStatus) ? (raw.status as MediaStatus) : undefined;
  const page = raw.page > 0 ? raw.page : 1;

  const filters: MediaListFilters = {
    kind,
    status,
    q: debouncedQ.trim() || undefined,
    page,
    pageSize: 24,
  };

  const setKind = (next?: MediaKind) => void setRaw({ kind: next ?? "", page: 1 });
  const setStatus = (next?: MediaStatus) => void setRaw({ status: next ?? "", page: 1 });
  const setSearch = (next: string) => void setRaw({ q: next, page: 1 });
  const setPage = (next: number) => void setRaw({ page: Math.max(1, next) });
  const clearFilters = () => void setRaw({ kind: "", status: "", q: "", page: 1 });

  const hasActiveFilters = Boolean(kind || status || raw.q.trim());

  return {
    filters,
    rawSearch: raw.q,
    kind,
    status,
    page,
    hasActiveFilters,
    setKind,
    setStatus,
    setSearch,
    setPage,
    clearFilters,
  };
}

export function useMediaList(filters: MediaListFilters, enabled = true) {
  return useQuery({
    queryKey: queryKeys.media.list(filters as Record<string, unknown>),
    queryFn: () => mediaService.list(filters),
    enabled,
  });
}
