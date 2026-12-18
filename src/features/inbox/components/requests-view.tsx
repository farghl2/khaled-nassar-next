"use client";

import Link from "next/link";
import { useState } from "react";
import { MailOpen, Paperclip, Search } from "lucide-react";
import { useTranslation } from "react-i18next";
import { SegmentedControl } from "@/shared/components/common/segmented-control";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { Input } from "@/shared/components/ui/input";
import type { ProofreadingRequestListItemDto } from "@/shared/contracts/proofreading-requests.contract";
import { cn } from "@/shared/utils/cn";
import { MESSAGE_SEGMENTS, type MessageSegment } from "../hooks/use-inbox";
import { useBulkProofreadingRequests, useProofreadingRequests, useRequestFilters } from "../hooks/use-requests";
import { inboxTime } from "../lib/format";
import { BulkBar, ListState, Pagination } from "./list-parts";

/** The proofreading requests tab (spec 10 §8): segments, search, bulk "Mark read" / "Archive"; cards on phones. */
export function RequestsView() {
  const { t } = useTranslation();
  const filters = useRequestFilters();
  const { data, isPending, isError, refetch } = useProofreadingRequests(filters.query);
  const bulk = useBulkProofreadingRequests();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const visible = new Set(data?.items.map((item) => item.id) ?? []);
  const chosen = [...selected].filter((id) => visible.has(id));
  const page = filters.query.page ?? 1;

  const toggle = (id: string, on: boolean) =>
    setSelected((current) => {
      const next = new Set(current);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  const state = isPending ? "loading" : isError ? "error" : data.items.length === 0 ? "empty" : null;
  return (
    <div className="flex flex-col gap-4">
      <SegmentedControl<MessageSegment>
        label={t("contactMessages.list.segmentsLabel")}
        options={MESSAGE_SEGMENTS.map((value) => ({ value, label: t(`contactMessages.segments.${value}`) }))}
        value={filters.segment}
        onChange={filters.setSegment}
        className="self-start"
      />
      <div className="relative">
        <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input type="search" value={filters.raw.q} onChange={(event) => filters.setSearch(event.target.value)} placeholder={t("proofreadingRequests.search")} aria-label={t("proofreadingRequests.search")} className="min-h-11 ps-9" />
      </div>
      <BulkBar count={chosen.length} busy={bulk.isPending} onRun={(action) => bulk.mutate({ ids: chosen, action }, { onSuccess: () => setSelected(new Set()) })} />
      {state ? (
        <ListState state={state} filtered={filters.filtered} emptyText={t("proofreadingRequests.empty")} onRetry={() => void refetch()} onClear={filters.clear} />
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {data?.items.map((request) => (
            <RequestRow key={request.id} request={request} checked={selected.has(request.id)} onCheck={(on) => toggle(request.id, on)} />
          ))}
        </ul>
      )}
      {data ? <Pagination page={page} pages={Math.max(1, Math.ceil(data.meta.total / data.meta.pageSize))} onPage={filters.setPage} /> : null}
    </div>
  );
}

function RequestRow({ request, checked, onCheck }: { request: ProofreadingRequestListItemDto; checked: boolean; onCheck: (on: boolean) => void }) {
  const { t, i18n } = useTranslation();
  const unread = request.status === "unread";
  return (
    <li className={cn("flex items-start gap-3 p-3", unread && "bg-primary-soft/40")}>
      <label className="flex size-11 shrink-0 cursor-pointer items-center justify-center">
        <Checkbox checked={checked} onCheckedChange={(value) => onCheck(value === true)} aria-label={t("contactMessages.list.select", { name: request.name })} />
      </label>
      <Link href={`/dashboard/inbox/requests/${request.id}`} className="flex min-h-11 min-w-0 flex-1 flex-col gap-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className={cn("truncate", unread ? "font-bold" : "font-semibold")}>{request.name}</span>
          {request.hasSample ? <Paperclip className="size-3.5 text-muted-foreground" role="img" aria-label={t("proofreadingRequests.hasSample")} /> : null}
          {request.repliedAt ? (
            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
              <MailOpen className="size-3.5" aria-hidden />
              {t("contactMessages.replied")}
            </span>
          ) : null}
          <time dateTime={request.createdAt} className="ms-auto text-xs text-muted-foreground">
            {inboxTime(request.createdAt, i18n.language)}
          </time>
        </span>
        <span className="line-clamp-1 text-sm" dir="auto">
          {request.bookTitle}
        </span>
        <span className="text-xs text-muted-foreground">{request.kinds.map((kind) => t(`works.kinds.${kind}`)).join(" · ")}</span>
      </Link>
    </li>
  );
}
