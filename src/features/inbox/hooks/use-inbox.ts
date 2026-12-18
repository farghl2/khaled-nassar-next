"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { parseAsInteger, parseAsString, useQueryStates } from "nuqs";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { queryKeys } from "@/shared/api/query-keys";
import { CONTACT_MESSAGE_TYPES, type ContactMessageDto, type ContactMessagesQueryDto, type ContactMessageType, type UpdateContactMessageRequestDto } from "@/shared/contracts/readers.contract";
import { apiErrorOf } from "@/shared/lib/api-error";
import { reportError } from "@/shared/lib/report-error";
import { useDebounce } from "@/shared/utils/debounce";
import { applyMessageChange } from "../lib/optimistic";
import { inboxService, type ContactMessagePage } from "../services/inbox.service";

/** The inbox's unread counts, for the tabs and the sidebar badge: every 60 s and on focus (spec 09 §8). */
export function useInboxCounts(enabled = true) {
  return useQuery({ queryKey: queryKeys.inbox.counts(), queryFn: inboxService.counts, enabled, refetchInterval: 60_000, refetchOnWindowFocus: true, meta: { silent: true } });
}

export const MESSAGE_SEGMENTS = ["unread", "read", "archived", "spam"] as const;
export type MessageSegment = (typeof MESSAGE_SEGMENTS)[number];

const isSegment = (value: string): value is MessageSegment => (MESSAGE_SEGMENTS as readonly string[]).includes(value);
const isType = (value: string): value is ContactMessageType => (CONTACT_MESSAGE_TYPES as readonly string[]).includes(value);

/** Segment, type, search and page live in the URL (nuqs), so back and refresh keep them. */
export function useMessageFilters() {
  const [raw, setRaw] = useQueryStates(
    { segment: parseAsString.withDefault("unread"), type: parseAsString.withDefault(""), q: parseAsString.withDefault(""), page: parseAsInteger.withDefault(1) },
    { history: "replace" },
  );
  const q = useDebounce(raw.q, 300).trim();
  const segment: MessageSegment = isSegment(raw.segment) ? raw.segment : "unread";
  const type = isType(raw.type) ? raw.type : undefined;
  const query: ContactMessagesQueryDto = {
    ...(segment === "spam" ? { spam: true } : { status: segment, spam: false }),
    ...(type ? { type } : {}),
    ...(q ? { q } : {}),
    page: Math.max(raw.page, 1),
    pageSize: 20,
  };
  return {
    raw,
    segment,
    type,
    query,
    setSegment: (next: MessageSegment) => void setRaw({ segment: next, page: 1 }),
    setType: (next: string) => void setRaw({ type: next, page: 1 }),
    setSearch: (next: string) => void setRaw({ q: next, page: 1 }),
    setPage: (next: number) => void setRaw({ page: next }),
    clear: () => void setRaw({ type: "", q: "", page: 1 }),
    filtered: Boolean(type || q),
  };
}

export function useContactMessages(query: ContactMessagesQueryDto) {
  return useQuery({ queryKey: queryKeys.contactMessages.list(query), queryFn: () => inboxService.list(query), placeholderData: keepPreviousData });
}

export function useContactMessage(id: string) {
  return useQuery({ queryKey: queryKeys.contactMessages.detail(id), queryFn: () => inboxService.get(id), enabled: Boolean(id), retry: false, meta: { silent: true } });
}

function useReport() {
  const { t } = useTranslation();
  return (error: unknown) => {
    const code = apiErrorOf(error).code;
    const message = code === "INBOX_TRANSITION_NOT_ALLOWED" ? t("contactMessages.errors.transition") : code === "CONTACT_MESSAGE_NOT_FOUND" ? t("contactMessages.errors.notFound") : t("errors.generic");
    reportError(error, { source: "inbox", message });
  };
}

/** Read/unread, replied and archive change at once and roll back on error (Rule 4). */
export function useUpdateContactMessage(id: string) {
  const queryClient = useQueryClient();
  const report = useReport();
  return useMutation({
    mutationFn: (change: UpdateContactMessageRequestDto) => inboxService.update(id, change),
    meta: { silent: true },
    onMutate: async (change) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.contactMessages.all });
      const detail = queryClient.getQueryData<ContactMessageDto>(queryKeys.contactMessages.detail(id));
      const lists = queryClient.getQueriesData<ContactMessagePage>({ queryKey: [...queryKeys.contactMessages.all, "list"] });
      if (detail) queryClient.setQueryData(queryKeys.contactMessages.detail(id), applyMessageChange(detail, change));
      for (const [key, page] of lists) {
        if (page) queryClient.setQueryData<ContactMessagePage>(key, { ...page, items: page.items.map((item) => (item.id === id ? applyMessageChange(item, change) : item)) });
      }
      return { detail, lists };
    },
    onError: (error, _change, context) => {
      if (context?.detail) queryClient.setQueryData(queryKeys.contactMessages.detail(id), context.detail);
      for (const [key, page] of context?.lists ?? []) queryClient.setQueryData(key, page);
      report(error);
    },
    onSuccess: (message) => queryClient.setQueryData(queryKeys.contactMessages.detail(id), message),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: [...queryKeys.contactMessages.all, "list"] });
      void queryClient.invalidateQueries({ queryKey: queryKeys.inbox.all });
    },
  });
}

export function useBulkContactMessages() {
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  const report = useReport();
  return useMutation({
    mutationFn: inboxService.bulk,
    meta: { silent: true },
    onError: report,
    onSuccess: ({ updated }) => toast.success(t("contactMessages.toasts.bulk", { count: updated })),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.contactMessages.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.inbox.all });
    },
  });
}

export function useDeleteContactMessage(id: string) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { t } = useTranslation();
  const report = useReport();
  return useMutation({
    mutationFn: () => inboxService.remove(id),
    meta: { silent: true },
    onError: report,
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: queryKeys.contactMessages.detail(id) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.contactMessages.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.inbox.all });
      toast.success(t("contactMessages.toasts.deleted"));
      router.push("/dashboard/inbox/messages");
    },
  });
}
