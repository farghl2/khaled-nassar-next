"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { parseAsInteger, parseAsString, useQueryStates } from "nuqs";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { queryKeys } from "@/shared/api/query-keys";
import type { ProofreadingRequestDto, ProofreadingRequestsQueryDto, UpdateProofreadingRequestDto } from "@/shared/contracts/proofreading-requests.contract";
import { apiErrorOf } from "@/shared/lib/api-error";
import { reportError } from "@/shared/lib/report-error";
import { useDebounce } from "@/shared/utils/debounce";
import { applyMessageChange } from "../lib/optimistic";
import { requestsService, type ProofreadingRequestPage } from "../services/inbox.service";
import { MESSAGE_SEGMENTS, type MessageSegment } from "./use-inbox";

const isSegment = (value: string): value is MessageSegment => (MESSAGE_SEGMENTS as readonly string[]).includes(value);

/** Segment, search and page in the URL, like the messages tab. */
export function useRequestFilters() {
  const [raw, setRaw] = useQueryStates({ segment: parseAsString.withDefault("unread"), q: parseAsString.withDefault(""), page: parseAsInteger.withDefault(1) }, { history: "replace" });
  const q = useDebounce(raw.q, 300).trim();
  const segment: MessageSegment = isSegment(raw.segment) ? raw.segment : "unread";
  const query: ProofreadingRequestsQueryDto = { ...(segment === "spam" ? { spam: true } : { status: segment, spam: false }), ...(q ? { q } : {}), page: Math.max(raw.page, 1), pageSize: 20 };
  return {
    raw,
    segment,
    query,
    setSegment: (next: MessageSegment) => void setRaw({ segment: next, page: 1 }),
    setSearch: (next: string) => void setRaw({ q: next, page: 1 }),
    setPage: (next: number) => void setRaw({ page: next }),
    clear: () => void setRaw({ q: "", page: 1 }),
    filtered: Boolean(q),
  };
}

export function useProofreadingRequests(query: ProofreadingRequestsQueryDto) {
  return useQuery({ queryKey: queryKeys.proofreadingRequests.list(query), queryFn: () => requestsService.list(query), placeholderData: keepPreviousData });
}

export function useProofreadingRequest(id: string) {
  return useQuery({ queryKey: queryKeys.proofreadingRequests.detail(id), queryFn: () => requestsService.get(id), enabled: Boolean(id), retry: false, meta: { silent: true } });
}

function useReport() {
  const { t } = useTranslation();
  return (error: unknown) => {
    const code = apiErrorOf(error).code;
    const known: Record<string, string> = {
      INBOX_TRANSITION_NOT_ALLOWED: t("contactMessages.errors.transition"),
      PROOFREADING_REQUEST_NOT_FOUND: t("proofreadingRequests.errors.notFound"),
      SAMPLE_DELETED: t("proofreadingRequests.errors.sampleDeleted"),
    };
    reportError(error, { source: "inbox", message: (code && known[code]) || t("errors.generic") });
  };
}

function useRefreshInbox() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: [...queryKeys.proofreadingRequests.all, "list"] });
    void queryClient.invalidateQueries({ queryKey: queryKeys.inbox.all });
  };
}

/** Status and "replied" change at once and roll back on error (Rule 4). */
export function useUpdateProofreadingRequest(id: string) {
  const queryClient = useQueryClient();
  const report = useReport();
  const refresh = useRefreshInbox();
  return useMutation({
    mutationFn: (change: UpdateProofreadingRequestDto) => requestsService.update(id, change),
    meta: { silent: true },
    onMutate: async (change) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.proofreadingRequests.all });
      const detail = queryClient.getQueryData<ProofreadingRequestDto>(queryKeys.proofreadingRequests.detail(id));
      const lists = queryClient.getQueriesData<ProofreadingRequestPage>({ queryKey: [...queryKeys.proofreadingRequests.all, "list"] });
      if (detail) queryClient.setQueryData(queryKeys.proofreadingRequests.detail(id), applyMessageChange(detail, change));
      for (const [key, page] of lists) if (page) queryClient.setQueryData<ProofreadingRequestPage>(key, { ...page, items: page.items.map((item) => (item.id === id ? applyMessageChange(item, change) : item)) });
      return { detail, lists };
    },
    onError: (error, _change, context) => {
      if (context?.detail) queryClient.setQueryData(queryKeys.proofreadingRequests.detail(id), context.detail);
      for (const [key, page] of context?.lists ?? []) queryClient.setQueryData(key, page);
      report(error);
    },
    onSuccess: (request) => queryClient.setQueryData(queryKeys.proofreadingRequests.detail(id), request),
    onSettled: refresh,
  });
}

export function useBulkProofreadingRequests() {
  const { t } = useTranslation();
  const report = useReport();
  const refresh = useRefreshInbox();
  return useMutation({ mutationFn: requestsService.bulk, meta: { silent: true }, onError: report, onSuccess: ({ updated }) => toast.success(t("contactMessages.toasts.bulk", { count: updated })), onSettled: refresh });
}

export function useDeleteProofreadingRequest(id: string) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { t } = useTranslation();
  const report = useReport();
  const refresh = useRefreshInbox();
  return useMutation({
    mutationFn: () => requestsService.remove(id),
    meta: { silent: true },
    onError: report,
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: queryKeys.proofreadingRequests.detail(id) });
      refresh();
      toast.success(t("proofreadingRequests.toasts.deleted"));
      router.push("/dashboard/inbox/requests");
    },
  });
}

/** Downloads the sample through a 5-minute link made on click, so it is always fresh (an attachment: the page stays). */
export function useSampleDownload(id: string) {
  const report = useReport();
  return useMutation({
    mutationFn: () => requestsService.sampleLink(id),
    meta: { silent: true },
    onError: report,
    onSuccess: ({ url }) => window.location.assign(url),
  });
}
