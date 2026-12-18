"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { parseAsString, useQueryStates } from "nuqs";
import { useTranslation } from "react-i18next";
import { queryKeys } from "@/shared/api/query-keys";
import { reportError } from "@/shared/lib/report-error";
import { readerDataService } from "../services/reader-data.service";

/** The search text and the deletion request it came from live in the URL (the message page links here prefilled). */
export function useReaderDataSearch() {
  const [raw, setRaw] = useQueryStates({ q: parseAsString.withDefault(""), requestId: parseAsString.withDefault("") }, { history: "replace" });
  return { q: raw.q.trim(), requestId: raw.requestId, search: (q: string) => void setRaw({ q }) };
}

export function useReaderDataMatches(q: string, requestId: string) {
  return useQuery({
    queryKey: queryKeys.readerData.find(q, requestId),
    queryFn: () => readerDataService.find(q, requestId || undefined),
    enabled: q.length >= 3,
    meta: { silent: true },
  });
}

export function useDeleteReaderData() {
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: readerDataService.remove,
    meta: { silent: true },
    onError: (error) => reportError(error, { source: "reader-data", message: t("errors.generic") }),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.readerData.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.contactMessages.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.inbox.all });
    },
  });
}
